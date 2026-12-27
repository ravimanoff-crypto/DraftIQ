"""Owner-scoped protected CRUD routes proving strict cross-user data isolation (Phase 4)."""

from __future__ import annotations

import re
import uuid as _uuid_mod
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, File, Query, Request, Response, UploadFile, status
from fastapi.responses import StreamingResponse
from starlette.concurrency import run_in_threadpool
import io
from sqlalchemy import or_, select
from sqlalchemy.orm import Session, defer

from app.core.config import get_settings
from app.core.database import get_db
from app.core.errors import AppError
from app.core.rate_limit import get_client_ip, rate_limiter
from app.models.analysis import AnalysisResult, Recommendation
from app.models.job import JobDescription
from app.models.resume import Resume
from app.models.user import User
from app.routes.deps import get_current_user
from app.ai.job_nlp import extract_job_structured_data
from app.schemas.resources import (
    AnalysisResultResponse,
    AnalysisRunRequest,
    ExtractionCorrectionRequest,
    JobCreateRequest,
    JobParseRequest,
    JobResponse,
    JobUpdateRequest,
    RecommendationResponse,
    ResumeCreateRequest,
    ResumeDetailResponse,
    ResumePreviewResponse,
    ResumeResponse,
    ResumeUpdateRequest,
    TaxonomySkillResponse,
)
from app.services.activity_service import record_activity
from app.services.analysis_service import format_analysis_markdown, run_and_persist_analysis
from app.services.job_service import create_job_with_extraction, sync_job_skills
from app.services.resume_service import (
    apply_extraction_corrections,
    build_resume_preview,
    delete_resume_and_storage,
    reprocess_resume,
    run_nlp_extraction,
    search_taxonomy_skills,
    upload_and_process_resume,
)
from app.services.storage_service import StorageBackend, storage_dependency

router = APIRouter(tags=["resources"])


def _req_id(request: Request) -> str:
    return getattr(request.state, "request_id", "unknown")


def _safe_attachment_filename(raw_name: str, fallback: str = "resume.pdf") -> str:
    cleaned = re.sub(r"[^A-Za-z0-9._ -]", "", raw_name.replace("\\", "/").split("/")[-1]).strip()
    if not cleaned or cleaned in {".", ".."} or not cleaned.strip("."):
        return fallback
    return cleaned[:120]


def _not_found(entity: str) -> AppError:
    # Return 404 (not 403) for non-owned private IDs to prevent resource ID enumeration.
    return AppError(
        status_code=404,
        code="RESOURCE_NOT_FOUND",
        message=f"The requested {entity} could not be found.",
    )


# --- Resumes (metadata CRUD + Phase 5 PDF upload, OCR, preview, private download, delete) ---


def _to_resume_detail(row: Resume) -> ResumeDetailResponse:
    preview = build_resume_preview(row)
    return ResumeDetailResponse(
        id=row.id,
        user_id=row.user_id,
        original_filename=row.original_filename,
        file_size_bytes=row.file_size_bytes,
        mime_type=row.mime_type,
        status=row.status,
        extraction_method=row.extraction_method,
        page_count=row.page_count,
        error_code=row.error_code,
        error_message=row.error_message,
        created_at=row.created_at,
        updated_at=row.updated_at,
        sha256_hash=row.sha256_hash,
        sections_json=row.sections_json,
        text_preview=preview["text_preview"],
        is_truncated=preview["is_truncated"],
    )


@router.post("/resumes/upload", response_model=ResumeDetailResponse, status_code=status.HTTP_201_CREATED)
async def upload_resume_pdf(
    request: Request,
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    storage: StorageBackend = Depends(storage_dependency),
) -> ResumeDetailResponse:
    settings = get_settings()
    if settings.rate_limit_enabled:
        rate_limiter.check(
            key=f"upload:ip:{get_client_ip(request)}",
            limit=settings.rate_limit_upload_per_minute,
            window_seconds=60,
        )
        rate_limiter.check(
            key=f"upload:user:{current_user.id}",
            limit=settings.rate_limit_upload_per_minute,
            window_seconds=60,
        )

    # Read at most max_bytes + 1 so oversized uploads cannot exhaust memory.
    max_bytes = settings.max_upload_size_mb * 1024 * 1024
    declared_len = request.headers.get("content-length")
    if declared_len and declared_len.isdigit() and int(declared_len) > max_bytes + (1024 * 1024):
        raise AppError(
            status_code=413,
            code="FILE_TOO_LARGE",
            message=f"File exceeds the {settings.max_upload_size_mb} MB upload limit.",
        )
    raw_bytes = await file.read(max_bytes + 1)

    row = await run_in_threadpool(
        upload_and_process_resume,
        db,
        user_id=current_user.id,
        filename=file.filename,
        content_type=file.content_type,
        data=raw_bytes,
        settings=settings,
        storage=storage,
    )
    record_activity(
        db,
        action="resume.upload",
        status_code=201,
        request_id=_req_id(request),
        user_id=current_user.id,
        resource_type="resume",
        resource_id=row.id,
    )
    return _to_resume_detail(row)


@router.post("/resumes", response_model=ResumeResponse, status_code=status.HTTP_201_CREATED)
def create_resume(
    payload: ResumeCreateRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ResumeResponse:
    row = Resume(
        user_id=current_user.id,
        original_filename=payload.original_filename.strip(),
        storage_key=f"{_uuid_mod.uuid4()}.pdf",
        file_size_bytes=payload.file_size_bytes,
        mime_type=payload.mime_type,
        status="uploaded",
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    record_activity(
        db,
        action="resume.create",
        status_code=201,
        request_id=_req_id(request),
        user_id=current_user.id,
        resource_type="resume",
        resource_id=row.id,
    )
    return ResumeResponse.model_validate(row)


@router.get("/resumes", response_model=list[ResumeResponse])
def list_resumes(
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[ResumeResponse]:
    rows = db.scalars(
        select(Resume)
        .options(defer(Resume.extracted_text), defer(Resume.sections_json))
        .where(Resume.user_id == current_user.id)
        .order_by(Resume.created_at.desc())
        .limit(limit)
        .offset(offset)
    ).all()
    return [ResumeResponse.model_validate(r) for r in rows]


@router.get("/resumes/{resume_id}", response_model=ResumeDetailResponse)
def get_resume(
    resume_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ResumeDetailResponse:
    row = db.scalar(
        select(Resume).where(Resume.id == resume_id, Resume.user_id == current_user.id)
    )
    if row is None:
        raise _not_found("resume")
    return _to_resume_detail(row)


@router.get("/resumes/{resume_id}/preview", response_model=ResumePreviewResponse)
def preview_resume(
    resume_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ResumePreviewResponse:
    row = db.scalar(
        select(Resume).where(Resume.id == resume_id, Resume.user_id == current_user.id)
    )
    if row is None:
        raise _not_found("resume")
    return ResumePreviewResponse(**build_resume_preview(row))


@router.get("/resumes/{resume_id}/file")
def download_resume_file(
    resume_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    storage: StorageBackend = Depends(storage_dependency),
) -> StreamingResponse:
    row = db.scalar(
        select(Resume).where(Resume.id == resume_id, Resume.user_id == current_user.id)
    )
    if row is None:
        raise _not_found("resume")
    pdf_bytes = storage.read(row.storage_key)
    safe_download_name = _safe_attachment_filename(row.original_filename)
    return StreamingResponse(
        io.BytesIO(pdf_bytes),
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="{safe_download_name}"',
            "X-Content-Type-Options": "nosniff",
        },
    )


@router.post("/resumes/{resume_id}/reprocess", response_model=ResumeDetailResponse)
def reprocess_resume_endpoint(
    resume_id: UUID,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    storage: StorageBackend = Depends(storage_dependency),
) -> ResumeDetailResponse:
    row = db.scalar(
        select(Resume).where(Resume.id == resume_id, Resume.user_id == current_user.id)
    )
    if row is None:
        raise _not_found("resume")
    updated = reprocess_resume(db, resume=row, storage=storage)
    record_activity(
        db,
        action="resume.reprocess",
        status_code=200,
        request_id=_req_id(request),
        user_id=current_user.id,
        resource_type="resume",
        resource_id=row.id,
    )
    return _to_resume_detail(updated)


@router.post("/resumes/{resume_id}/extract")
def extract_resume_nlp_endpoint(
    resume_id: UUID,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    row = db.scalar(
        select(Resume).where(Resume.id == resume_id, Resume.user_id == current_user.id)
    )
    if row is None:
        raise _not_found("resume")
    structured = run_nlp_extraction(db, resume=row)
    record_activity(
        db,
        action="resume.nlp_extract",
        status_code=200,
        request_id=_req_id(request),
        user_id=current_user.id,
        resource_type="resume",
        resource_id=row.id,
    )
    return structured


@router.patch("/resumes/{resume_id}/extraction")
def correct_resume_extraction_endpoint(
    resume_id: UUID,
    payload: ExtractionCorrectionRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    row = db.scalar(
        select(Resume).where(Resume.id == resume_id, Resume.user_id == current_user.id)
    )
    if row is None:
        raise _not_found("resume")
    updated = apply_extraction_corrections(
        db,
        resume=row,
        patch=payload.model_dump(exclude_unset=True),
    )
    record_activity(
        db,
        action="resume.extraction.corrected",
        status_code=200,
        request_id=_req_id(request),
        user_id=current_user.id,
        resource_type="resume",
        resource_id=row.id,
    )
    return updated


@router.get("/skills", response_model=list[TaxonomySkillResponse])
def list_taxonomy_skills(
    q: str = "",
    category: str = "",
    _current_user: User = Depends(get_current_user),
) -> list[TaxonomySkillResponse]:
    return [TaxonomySkillResponse(**item) for item in search_taxonomy_skills(query=q, category=category)]


@router.patch("/resumes/{resume_id}", response_model=ResumeResponse)
def update_resume(
    resume_id: UUID,
    payload: ResumeUpdateRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ResumeResponse:
    row = db.scalar(
        select(Resume).where(Resume.id == resume_id, Resume.user_id == current_user.id)
    )
    if row is None:
        raise _not_found("resume")
    row.original_filename = payload.original_filename.strip()
    db.commit()
    db.refresh(row)
    record_activity(
        db,
        action="resume.update",
        status_code=200,
        request_id=_req_id(request),
        user_id=current_user.id,
        resource_type="resume",
        resource_id=row.id,
    )
    return ResumeResponse.model_validate(row)


@router.delete("/resumes/{resume_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_resume(
    resume_id: UUID,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    storage: StorageBackend = Depends(storage_dependency),
) -> Response:
    row = db.scalar(
        select(Resume).where(Resume.id == resume_id, Resume.user_id == current_user.id)
    )
    if row is None:
        raise _not_found("resume")
    delete_resume_and_storage(db, resume=row, storage=storage)
    record_activity(
        db,
        action="resume.delete",
        status_code=204,
        request_id=_req_id(request),
        user_id=current_user.id,
        resource_type="resume",
        resource_id=resume_id,
    )
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# --- Job Descriptions (Phase 7 parse preview -> review/edit -> save) ---


@router.post("/job-descriptions/parse")
def parse_job_preview(
    payload: JobParseRequest,
    request: Request,
    _current_user: User = Depends(get_current_user),
) -> dict:
    """Preview extracted JD fields without saving so the user can review and edit first."""
    settings = get_settings()
    if settings.rate_limit_enabled:
        rate_limiter.check(
            key=f"parse:ip:{get_client_ip(request)}",
            limit=settings.rate_limit_parse_per_minute,
            window_seconds=60,
        )
    return extract_job_structured_data(
        title=payload.title,
        company=payload.company,
        raw_description=payload.raw_description,
    )


@router.post("/job-descriptions", response_model=JobResponse, status_code=status.HTTP_201_CREATED)
def create_job(
    payload: JobCreateRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> JobResponse:
    reviewed = {
        "mandatory_skills": [s.model_dump() for s in payload.mandatory_skills]
        if payload.mandatory_skills is not None
        else None,
        "preferred_skills": [s.model_dump() for s in payload.preferred_skills]
        if payload.preferred_skills is not None
        else None,
        "education": payload.education,
        "experience": payload.experience,
        "responsibilities": payload.responsibilities,
        "certifications": payload.certifications,
        "keywords": payload.keywords,
    }
    has_reviewed = any(v is not None for v in reviewed.values())

    row = create_job_with_extraction(
        db,
        owner_user_id=current_user.id,
        title=payload.title,
        company=payload.company,
        location=payload.location,
        raw_description=payload.raw_description,
        experience_level=payload.experience_level,
        reviewed=reviewed if has_reviewed else None,
    )
    record_activity(
        db,
        action="job.create",
        status_code=201,
        request_id=_req_id(request),
        user_id=current_user.id,
        resource_type="job_description",
        resource_id=row.id,
    )
    return JobResponse.model_validate(row)


@router.get("/job-descriptions", response_model=list[JobResponse])
def list_jobs(
    include_samples: bool = True,
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[JobResponse]:
    stmt = select(JobDescription)
    if include_samples:
        stmt = stmt.where(
            or_(
                JobDescription.owner_user_id == current_user.id,
                JobDescription.is_sample.is_(True),
            )
        )
    else:
        stmt = stmt.where(JobDescription.owner_user_id == current_user.id)
    rows = db.scalars(
        stmt.order_by(JobDescription.created_at.desc()).limit(limit).offset(offset)
    ).all()
    return [JobResponse.model_validate(r) for r in rows]


@router.get("/job-descriptions/{job_id}", response_model=JobResponse)
def get_job(
    job_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> JobResponse:
    row = db.scalar(
        select(JobDescription).where(
            JobDescription.id == job_id,
            or_(
                JobDescription.owner_user_id == current_user.id,
                JobDescription.is_sample.is_(True),
            ),
        )
    )
    if row is None:
        raise _not_found("job description")
    return JobResponse.model_validate(row)


@router.patch("/job-descriptions/{job_id}", response_model=JobResponse)
def update_job(
    job_id: UUID,
    payload: JobUpdateRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> JobResponse:
    row = db.get(JobDescription, job_id)
    if row is None:
        raise _not_found("job description")
    if row.is_sample and current_user.role != "admin":
        raise AppError(
            status_code=403,
            code="FORBIDDEN",
            message="Sample job descriptions are read-only.",
        )
    if not row.is_sample and row.owner_user_id != current_user.id:
        raise _not_found("job description")

    data = payload.model_dump(exclude_unset=True)
    review_keys = {
        "mandatory_skills",
        "preferred_skills",
        "education",
        "experience",
        "responsibilities",
        "certifications",
        "keywords",
    }
    for field in ("title", "company", "location", "raw_description", "experience_level"):
        if field in data:
            setattr(row, field, data[field])

    touched_review = any(k in data for k in review_keys)
    if touched_review or "raw_description" in data or "title" in data:
        re_extracted = extract_job_structured_data(
            title=row.title,
            company=row.company,
            raw_description=row.raw_description,
        )
        merged = dict(row.parsed_json or re_extracted)
        if "raw_description" in data and not touched_review:
            merged = re_extracted
        for k in review_keys:
            if k in data and data[k] is not None:
                merged[k] = data[k]
        if touched_review:
            merged["meta"] = {**merged.get("meta", {}), "user_reviewed": True}
        row.parsed_json = merged
        sync_job_skills(
            db,
            row.id,
            merged.get("mandatory_skills", []),
            merged.get("preferred_skills", []),
        )

    db.commit()
    db.refresh(row)
    record_activity(
        db,
        action="job.update",
        status_code=200,
        request_id=_req_id(request),
        user_id=current_user.id,
        resource_type="job_description",
        resource_id=row.id,
    )
    return JobResponse.model_validate(row)


@router.delete("/job-descriptions/{job_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_job(
    job_id: UUID,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    row = db.get(JobDescription, job_id)
    if row is None:
        raise _not_found("job description")
    if row.is_sample and current_user.role != "admin":
        raise AppError(
            status_code=403,
            code="FORBIDDEN",
            message="Sample job descriptions are read-only.",
        )
    if not row.is_sample and row.owner_user_id != current_user.id:
        raise _not_found("job description")

    db.delete(row)
    db.commit()
    record_activity(
        db,
        action="job.delete",
        status_code=204,
        request_id=_req_id(request),
        user_id=current_user.id,
        resource_type="job_description",
        resource_id=job_id,
    )
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# --- Analysis Results & Recommendations (Phase 10 wired end-to-end) ---


@router.post("/analysis-results", response_model=AnalysisResultResponse, status_code=status.HTTP_201_CREATED)
def run_analysis(
    payload: AnalysisRunRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AnalysisResultResponse:
    settings = get_settings()
    if settings.rate_limit_enabled:
        rate_limiter.check(
            key=f"analysis:user:{current_user.id}",
            limit=settings.rate_limit_analysis_per_minute,
            window_seconds=60,
        )
    resume = db.scalar(
        select(Resume).where(Resume.id == payload.resume_id, Resume.user_id == current_user.id)
    )
    if resume is None:
        raise _not_found("resume")

    job = db.scalar(
        select(JobDescription).where(
            JobDescription.id == payload.job_description_id,
            or_(
                JobDescription.owner_user_id == current_user.id,
                JobDescription.is_sample.is_(True),
            ),
        )
    )
    if job is None:
        raise _not_found("job description")

    row = run_and_persist_analysis(db, user_id=current_user.id, resume=resume, job=job)
    record_activity(
        db,
        action="analysis.run",
        status_code=201,
        request_id=_req_id(request),
        user_id=current_user.id,
        resource_type="analysis_result",
        resource_id=row.id,
    )
    return AnalysisResultResponse.model_validate(row)


@router.get("/analysis-results", response_model=list[AnalysisResultResponse])
def list_analysis_results(
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[AnalysisResultResponse]:
    rows = db.scalars(
        select(AnalysisResult)
        .where(AnalysisResult.user_id == current_user.id)
        .order_by(AnalysisResult.created_at.desc())
        .limit(limit)
        .offset(offset)
    ).all()
    return [AnalysisResultResponse.model_validate(r) for r in rows]


@router.get("/analysis-results/{result_id}", response_model=AnalysisResultResponse)
def get_analysis_result(
    result_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AnalysisResultResponse:
    row = db.scalar(
        select(AnalysisResult).where(
            AnalysisResult.id == result_id, AnalysisResult.user_id == current_user.id
        )
    )
    if row is None:
        raise _not_found("analysis result")
    return AnalysisResultResponse.model_validate(row)


@router.get("/analysis-results/{result_id}/roadmap")
def get_analysis_roadmap(
    result_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    row = db.scalar(
        select(AnalysisResult).where(
            AnalysisResult.id == result_id, AnalysisResult.user_id == current_user.id
        )
    )
    if row is None:
        raise _not_found("analysis result")
    payload = row.explanation_json or {}
    return {
        "analysis_result_id": str(row.id),
        "overall_score": float(row.overall_score),
        "roadmap": payload.get("roadmap") or {},
        "explanation": payload.get("explanation") or {},
    }


@router.get("/analysis-results/{result_id}/export")
def export_analysis_result(
    result_id: UUID,
    format: Literal["md", "json"] = "md",
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    row = db.scalar(
        select(AnalysisResult).where(
            AnalysisResult.id == result_id, AnalysisResult.user_id == current_user.id
        )
    )
    if row is None:
        raise _not_found("analysis result")
    if format == "json":
        return Response(
            content=AnalysisResultResponse.model_validate(row).model_dump_json(indent=2),
            media_type="application/json",
            headers={
                "Content-Disposition": f'attachment; filename="draftiq-analysis-{row.id}.json"',
                "X-Content-Type-Options": "nosniff",
            },
        )
    return Response(
        content=format_analysis_markdown(row),
        media_type="text/markdown; charset=utf-8",
        headers={
            "Content-Disposition": f'attachment; filename="draftiq-analysis-{row.id}.md"',
            "X-Content-Type-Options": "nosniff",
        },
    )


@router.delete("/analysis-results/{result_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_analysis_result(
    result_id: UUID,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    row = db.scalar(
        select(AnalysisResult).where(
            AnalysisResult.id == result_id, AnalysisResult.user_id == current_user.id
        )
    )
    if row is None:
        raise _not_found("analysis result")
    db.delete(row)
    db.commit()
    record_activity(
        db,
        action="analysis.delete",
        status_code=204,
        request_id=_req_id(request),
        user_id=current_user.id,
        resource_type="analysis_result",
        resource_id=result_id,
    )
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/recommendations", response_model=list[RecommendationResponse])
def list_recommendations(
    analysis_result_id: UUID | None = None,
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[RecommendationResponse]:
    stmt = select(Recommendation).where(
        or_(
            Recommendation.user_id == current_user.id,
            Recommendation.is_sample_catalog.is_(True),
        )
    )
    if analysis_result_id is not None:
        stmt = stmt.where(Recommendation.analysis_result_id == analysis_result_id)
    rows = db.scalars(
        stmt.order_by(Recommendation.priority_score.desc()).limit(limit).offset(offset)
    ).all()
    return [RecommendationResponse.model_validate(r) for r in rows]


@router.get("/recommendations/{rec_id}", response_model=RecommendationResponse)
def get_recommendation(
    rec_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> RecommendationResponse:
    row = db.scalar(
        select(Recommendation).where(
            Recommendation.id == rec_id,
            or_(
                Recommendation.user_id == current_user.id,
                Recommendation.is_sample_catalog.is_(True),
            ),
        )
    )
    if row is None:
        raise _not_found("recommendation")
    return RecommendationResponse.model_validate(row)


@router.delete("/recommendations/{rec_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_recommendation(
    rec_id: UUID,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    row = db.get(Recommendation, rec_id)
    if row is None:
        raise _not_found("recommendation")
    if row.is_sample_catalog and current_user.role != "admin":
        raise AppError(
            status_code=403,
            code="FORBIDDEN",
            message="Sample catalog recommendations are read-only.",
        )
    if not row.is_sample_catalog and row.user_id != current_user.id:
        raise _not_found("recommendation")
    db.delete(row)
    db.commit()
    record_activity(
        db,
        action="recommendation.delete",
        status_code=204,
        request_id=_req_id(request),
        user_id=current_user.id,
        resource_type="recommendation",
        resource_id=rec_id,
    )
    return Response(status_code=status.HTTP_204_NO_CONTENT)
