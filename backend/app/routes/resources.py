"""Owner-scoped protected CRUD routes proving strict cross-user data isolation (Phase 4)."""

from __future__ import annotations

import uuid
from uuid import UUID

from fastapi import APIRouter, Depends, Request, Response, status
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.errors import AppError
from app.models.analysis import AnalysisResult, Recommendation
from app.models.job import JobDescription
from app.models.resume import Resume
from app.models.user import User
from app.routes.deps import get_current_user
from app.schemas.resources import (
    AnalysisResultResponse,
    JobCreateRequest,
    JobResponse,
    JobUpdateRequest,
    RecommendationResponse,
    ResumeCreateRequest,
    ResumeResponse,
    ResumeUpdateRequest,
)
from app.services.activity_service import record_activity

router = APIRouter(tags=["resources"])


def _req_id(request: Request) -> str:
    return getattr(request.state, "request_id", "unknown")


def _not_found(entity: str) -> AppError:
    # Return 404 (not 403) for non-owned private IDs to prevent resource ID enumeration.
    return AppError(
        status_code=404,
        code="RESOURCE_NOT_FOUND",
        message=f"The requested {entity} could not be found.",
    )


# --- Resumes (metadata CRUD only in Phase 4; PDF upload/OCR added in Phase 5) ---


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
        storage_key=f"{uuid.uuid4()}.pdf",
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
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[ResumeResponse]:
    rows = db.scalars(
        select(Resume)
        .where(Resume.user_id == current_user.id)
        .order_by(Resume.created_at.desc())
    ).all()
    return [ResumeResponse.model_validate(r) for r in rows]


@router.get("/resumes/{resume_id}", response_model=ResumeResponse)
def get_resume(
    resume_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ResumeResponse:
    row = db.scalar(
        select(Resume).where(Resume.id == resume_id, Resume.user_id == current_user.id)
    )
    if row is None:
        raise _not_found("resume")
    return ResumeResponse.model_validate(row)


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
) -> Response:
    row = db.scalar(
        select(Resume).where(Resume.id == resume_id, Resume.user_id == current_user.id)
    )
    if row is None:
        raise _not_found("resume")
    db.delete(row)
    db.commit()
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


# --- Job Descriptions ---


@router.post("/job-descriptions", response_model=JobResponse, status_code=status.HTTP_201_CREATED)
def create_job(
    payload: JobCreateRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> JobResponse:
    row = JobDescription(
        owner_user_id=current_user.id,
        title=payload.title.strip(),
        company=payload.company,
        location=payload.location,
        raw_description=payload.raw_description,
        experience_level=payload.experience_level,
        is_sample=False,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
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
    rows = db.scalars(stmt.order_by(JobDescription.created_at.desc())).all()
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

    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(row, field, value)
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


# --- Analysis Results & Recommendations (owner-scoped read/delete) ---


@router.get("/analysis-results", response_model=list[AnalysisResultResponse])
def list_analysis_results(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[AnalysisResultResponse]:
    rows = db.scalars(
        select(AnalysisResult)
        .where(AnalysisResult.user_id == current_user.id)
        .order_by(AnalysisResult.created_at.desc())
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


@router.delete("/analysis-results/{result_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_analysis_result(
    result_id: UUID,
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
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/recommendations", response_model=list[RecommendationResponse])
def list_recommendations(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[RecommendationResponse]:
    rows = db.scalars(
        select(Recommendation)
        .where(
            or_(
                Recommendation.user_id == current_user.id,
                Recommendation.is_sample_catalog.is_(True),
            )
        )
        .order_by(Recommendation.priority_score.desc())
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
    return Response(status_code=status.HTTP_204_NO_CONTENT)
