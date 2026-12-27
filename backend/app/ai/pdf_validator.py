"""PDF upload validation: filename sanitization, size, real %PDF- signature, encryption, corruption, page limit."""

from __future__ import annotations

import hashlib
import ntpath
import re
from dataclasses import dataclass

from app.ai.pdf_errors import (
    CorruptPdfError,
    EmptyPdfError,
    EncryptedPdfError,
    FileTooLargeError,
    InvalidPdfSignatureError,
    TooManyPagesError,
)

PDF_MAGIC_SIGNATURE = b"%PDF-"
_ALLOWED_DECLARED_MIMES = frozenset({"application/pdf", "application/x-pdf", "application/octet-stream", ""})
_CONTROL_CHARS_RE = re.compile(r"[\x00-\x1f\x7f]+")


@dataclass(frozen=True)
class ValidatedPdfInfo:
    safe_filename: str
    file_size_bytes: int
    sha256_hash: str
    page_count: int


def sanitize_display_filename(raw_name: str | None) -> str:
    """Sanitize a filename strictly for display metadata (never used as a storage path)."""
    name = (raw_name or "resume.pdf").strip()
    # Strip Windows and POSIX directory components.
    name = ntpath.basename(name.replace("\\", "/"))
    name = _CONTROL_CHARS_RE.sub("", name).strip()
    if not name or name in {".", ".."}:
        name = "resume.pdf"
    if len(name) > 255:
        stem = name[:-4] if name.lower().endswith(".pdf") else name
        name = f"{stem[:251]}.pdf"
    return name


def has_pdf_signature(data: bytes) -> bool:
    """Verify real PDF magic header (allowing optional leading UTF-8 BOM or whitespace)."""
    prefix = data[:1024].lstrip(b"\xef\xbb\xbf\r\n\t ")
    return prefix.startswith(PDF_MAGIC_SIGNATURE)


def validate_pdf_bytes(
    data: bytes,
    *,
    filename: str | None,
    declared_content_type: str | None = "application/pdf",
    max_size_mb: int = 5,
    max_pages: int = 15,
) -> ValidatedPdfInfo:
    if not data:
        raise EmptyPdfError()

    max_bytes = max_size_mb * 1024 * 1024
    if len(data) > max_bytes:
        raise FileTooLargeError(max_size_mb)

    normalized_mime = (declared_content_type or "").split(";")[0].strip().lower()
    if normalized_mime not in _ALLOWED_DECLARED_MIMES:
        raise InvalidPdfSignatureError()

    if not has_pdf_signature(data):
        raise InvalidPdfSignatureError()

    try:
        import pymupdf
    except ImportError as exc:
        raise CorruptPdfError() from exc

    doc = None
    try:
        doc = pymupdf.open(stream=data, filetype="pdf")
    except Exception as exc:
        raise CorruptPdfError() from exc

    try:
        if doc.is_encrypted:
            raise EncryptedPdfError()
        page_count = doc.page_count
        if page_count < 1:
            raise CorruptPdfError()
        if page_count > max_pages:
            raise TooManyPagesError(page_count=page_count, max_pages=max_pages)
        # Touch first page metadata to catch broken xref tables or extreme rendering-bomb dimensions.
        first_rect = doc.load_page(0).rect
        if not (0 < first_rect.width <= 10_000 and 0 < first_rect.height <= 10_000):
            raise CorruptPdfError()
    except (EncryptedPdfError, CorruptPdfError, TooManyPagesError):
        raise
    except Exception as exc:
        raise CorruptPdfError() from exc
    finally:
        if doc is not None:
            doc.close()

    return ValidatedPdfInfo(
        safe_filename=sanitize_display_filename(filename),
        file_size_bytes=len(data),
        sha256_hash=hashlib.sha256(data).hexdigest(),
        page_count=page_count,
    )
