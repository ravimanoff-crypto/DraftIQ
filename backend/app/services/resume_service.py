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
from app.models.resume import Resume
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
