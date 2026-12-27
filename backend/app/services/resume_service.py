"""Resume upload, extraction orchestration, preview formatting, and deletion service."""

from __future__ import annotations

from uuid import UUID

from sqlalchemy.orm import Session

from app.ai.pdf_errors import (
    CorruptPdfError,
    EmptyPdfError,
    EncryptedPdfError,
    FileTooLargeError,
    InvalidPdfSignatureError,
    NoTextExtractedError,
    OcrFailedError,
    OcrUnavailableError,
    TooManyPagesError,
)
from app.ai.pdf_extractor import extract_pdf_text
from app.ai.pdf_validator import validate_pdf_bytes
from app.ai.section_parser import parse_resume_sections
from app.core.config import Settings, get_settings
from app.core.errors import AppError
from decimal import Decimal
import re
from sqlalchemy import delete, select
from app.ai.resume_nlp import extract_resume_structured_data
from app.ai.skill_extractor import load_skill_taxonomy
from app.models.resume import Resume, ResumeSkill
from app.models.skill import Skill
from app.services.storage_service import StorageBackend, generate_storage_key, get_storage_backend


def _translate_validation_error(exc: Exception) -> AppError:
    if isinstance(exc, EmptyPdfError):
        return AppError(status_code=400, code=exc.code, message=exc.message)
    if isinstance(exc, FileTooLargeError):
        return AppError(status_code=413, code=exc.code, message=exc.message)
    if isinstance(exc, InvalidPdfSignatureError):
        return AppError(status_code=415, code=exc.code, message=exc.message)
    if isinstance(exc, (EncryptedPdfError, CorruptPdfError, TooManyPagesError)):
        return AppError(status_code=422, code=exc.code, message=exc.message)
    return AppError(status_code=422, code="PDF_CORRUPT", message="The PDF file could not be validated.")


def _apply_extraction(resume: Resume, data: bytes, settings: Settings) -> None:
    try:
        result = extract_pdf_text(
            data,
            ocr_min_chars_threshold=settings.ocr_min_chars_threshold,
            ocr_render_dpi=settings.ocr_render_dpi,
            tesseract_cmd=settings.tesseract_cmd,
        )
        sections = parse_resume_sections(result.cleaned_text)
        sections["layout_hint"] = result.layout_hint
        sections["scanned_pages"] = result.scanned_pages
        sections["ocr_pages"] = result.ocr_pages

        resume.status = "completed"
        resume.extraction_method = result.extraction_method
        resume.page_count = result.page_count
        resume.extracted_text = result.cleaned_text
        resume.sections_json = sections
        resume.error_code = None
        resume.error_message = None
    except (OcrUnavailableError, NoTextExtractedError) as exc:
        resume.status = "needs_ocr"
        resume.extraction_method = None
        resume.error_code = exc.code
        resume.error_message = exc.message
    except (OcrFailedError, CorruptPdfError, EncryptedPdfError) as exc:
        resume.status = "failed"
        resume.extraction_method = None
        resume.error_code = exc.code
        resume.error_message = exc.message


def upload_and_process_resume(
    db: Session,
    *,
    user_id: UUID,
    filename: str | None,
    content_type: str | None,
    data: bytes,
    settings: Settings | None = None,
    storage: StorageBackend | None = None,
) -> Resume:
    cfg = settings or get_settings()
    store = storage or get_storage_backend(cfg)

    try:
        info = validate_pdf_bytes(
            data,
            filename=filename,
            declared_content_type=content_type,
            max_size_mb=cfg.max_upload_size_mb,
            max_pages=cfg.max_pdf_pages,
        )
    except (
        EmptyPdfError,
        FileTooLargeError,
        InvalidPdfSignatureError,
        EncryptedPdfError,
        CorruptPdfError,
        TooManyPagesError,
    ) as exc:
        raise _translate_validation_error(exc) from exc

    storage_key = generate_storage_key()
    store.save(storage_key, data, content_type="application/pdf")

    resume = Resume(
        user_id=user_id,
        original_filename=info.safe_filename,
        storage_key=storage_key,
        file_size_bytes=info.file_size_bytes,
        sha256_hash=info.sha256_hash,
        mime_type="application/pdf",
        status="processing",
        page_count=info.page_count,
    )

    try:
        _apply_extraction(resume, data, cfg)
        db.add(resume)
        db.commit()
        db.refresh(resume)
        return resume
    except Exception:
        db.rollback()
        # Clean up orphaned storage file if DB commit fails.
        store.delete(storage_key)
        raise


def reprocess_resume(
    db: Session,
    *,
    resume: Resume,
    settings: Settings | None = None,
    storage: StorageBackend | None = None,
) -> Resume:
    cfg = settings or get_settings()
    store = storage or get_storage_backend(cfg)
    raw_bytes = store.read(resume.storage_key)
    resume.status = "processing"
    _apply_extraction(resume, raw_bytes, cfg)
    db.commit()
    db.refresh(resume)
    return resume


def delete_resume_and_storage(
    db: Session,
    *,
    resume: Resume,
    storage: StorageBackend | None = None,
    settings: Settings | None = None,
) -> None:
    cfg = settings or get_settings()
    store = storage or get_storage_backend(cfg)
    storage_key = resume.storage_key
    db.delete(resume)
    db.commit()
    # Delete file strictly after DB commit succeeds (idempotent if already removed).
    store.delete(storage_key)


def build_resume_preview(resume: Resume, *, max_chars: int = 2000) -> dict:
    full_text = resume.extracted_text or ""
    truncated = len(full_text) > max_chars
    return {
        "id": resume.id,
        "original_filename": resume.original_filename,
        "file_size_bytes": resume.file_size_bytes,
        "status": resume.status,
        "extraction_method": resume.extraction_method,
        "page_count": resume.page_count,
        "error_code": resume.error_code,
        "error_message": resume.error_message,
        "sections": resume.sections_json or {},
        "text_preview": full_text[:max_chars],
        "is_truncated": truncated,
        "updated_at": resume.updated_at,
    }


def _slugify(value: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", value.strip().lower()).strip("-")
    return slug[:100] or "custom-skill"


def _sync_resume_skills_table(
    db: Session,
    resume_id: UUID,
    technical_skills: list[dict],
    soft_skills: list[dict],
) -> None:
    """Persist deduplicated extracted or manually corrected skills into skills + resume_skills."""
    db.execute(delete(ResumeSkill).where(ResumeSkill.resume_id == resume_id))
    combined = technical_skills + soft_skills
    seen_slugs: set[str] = set()

    for item in combined:
        slug = _slugify(item.get("slug") or item.get("name", ""))
        if slug in seen_slugs:
            continue
        seen_slugs.add(slug)

        skill_row = db.scalar(select(Skill).where(Skill.slug == slug))
        if skill_row is None:
            skill_row = Skill(
                slug=slug,
                name=str(item.get("name", slug))[:120],
                category=str(item.get("category", "other"))[:64],
                aliases_json=[],
                is_sample_seed=False,
            )
            db.add(skill_row)
            db.flush()

        raw_source = item.get("source", "taxonomy_match")
        db_source = (
            raw_source
            if raw_source in {"taxonomy_match", "spacy_ner", "manual_edit"}
            else "taxonomy_match"
        )
        conf_val = max(0.0, min(1.0, float(item.get("confidence", 1.0))))
        db.add(
            ResumeSkill(
                resume_id=resume_id,
                skill_id=skill_row.id,
                source=db_source,
                confidence=Decimal(f"{conf_val:.3f}"),
                evidence_snippet=str(item.get("evidence", ""))[:240] or None,
            )
        )


def run_nlp_extraction(db: Session, *, resume: Resume) -> dict:
    if not resume.extracted_text or resume.status != "completed":
        raise AppError(
            status_code=409,
            code="RESUME_NOT_READY",
            message="Resume text extraction must complete before running NLP extraction.",
        )
    structured = extract_resume_structured_data(resume.extracted_text)
    merged_sections = dict(resume.sections_json or {})
    merged_sections["nlp_extraction"] = structured
    resume.sections_json = merged_sections
    _sync_resume_skills_table(
        db,
        resume.id,
        structured["technical_skills"],
        structured["soft_skills"],
    )
    db.commit()
    db.refresh(resume)
    return structured


def apply_extraction_corrections(
    db: Session,
    *,
    resume: Resume,
    patch: dict,
) -> dict:
    """Apply user manual edits; every corrected item gets source='manual_edit' and confidence=1.0."""
    merged_sections = dict(resume.sections_json or {})
    current = dict(
        merged_sections.get("nlp_extraction")
        or {
            "contact": {},
            "technical_skills": [],
            "soft_skills": [],
            "education": [],
            "experience": [],
            "projects": [],
            "certifications": [],
            "meta": {},
        }
    )

    if patch.get("contact") is not None:
        updated_contact = dict(current.get("contact") or {})
        for key, value in patch["contact"].items():
            if value is None or str(value).strip() == "":
                updated_contact[key] = None
            else:
                updated_contact[key] = {
                    "value": str(value).strip(),
                    "evidence": "Edited by user",
                    "confidence": 1.0,
                    "source": "manual_edit",
                }
        current["contact"] = updated_contact

    for skill_field, kind in (("technical_skills", "technical"), ("soft_skills", "soft")):
        if patch.get(skill_field) is not None:
            current[skill_field] = [
                {
                    "slug": _slugify(item["slug"] or item["name"]),
                    "name": item["name"].strip(),
                    "category": item.get("category") or ("soft_skill" if kind == "soft" else "other"),
                    "kind": kind,
                    "matched_term": item["name"].strip(),
                    "source": "manual_edit",
                    "section": "manual_edit",
                    "mentions": 1,
                    "evidence": "Edited by user",
                    "confidence": 1.0,
                    "confidence_breakdown": {"manual_override": 1.0},
                }
                for item in patch[skill_field]
            ]

    for list_field in ("education", "experience", "projects", "certifications"):
        if patch.get(list_field) is not None:
            current[list_field] = [
                {
                    **entry,
                    "source": "manual_edit",
                    "evidence": entry.get("evidence") or "Edited by user",
                    "confidence": 1.0,
                }
                for entry in patch[list_field]
            ]

    meta = dict(current.get("meta") or {})
    meta["manually_corrected"] = True
    current["meta"] = meta

    merged_sections["nlp_extraction"] = current
    resume.sections_json = merged_sections
    _sync_resume_skills_table(
        db,
        resume.id,
        current.get("technical_skills", []),
        current.get("soft_skills", []),
    )
    db.commit()
    db.refresh(resume)
    return current


def search_taxonomy_skills(query: str = "", category: str = "") -> list[dict]:
    _ver, entries = load_skill_taxonomy()
    q = query.strip().lower()
    cat = category.strip().lower()
    results = []
    for entry in entries:
        if cat and entry.category.lower() != cat:
            continue
        if q:
            haystack = " ".join([entry.slug, entry.name, *entry.synonyms]).lower()
            if q not in haystack:
                continue
        results.append(
            {
                "slug": entry.slug,
                "name": entry.name,
                "category": entry.category,
                "kind": entry.kind,
                "synonyms": list(entry.synonyms),
            }
        )
    return results
