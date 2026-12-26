"""Phase 5 tests: storage interface, PDF validation, extraction, OCR fallback, cleaning, sections, API."""

from __future__ import annotations

import re

import pytest
from fastapi.testclient import TestClient

from app.ai.ocr_engine import is_ocr_available
from app.ai.pdf_errors import (
    CorruptPdfError,
    EmptyPdfError,
    EncryptedPdfError,
    FileTooLargeError,
    InvalidPdfSignatureError,
    OcrUnavailableError,
    TooManyPagesError,
)
from app.ai.pdf_extractor import extract_pdf_text
from app.ai.pdf_validator import sanitize_display_filename, validate_pdf_bytes
from app.ai.section_parser import parse_resume_sections
from app.ai.text_cleaner import clean_pages, clean_resume_text
from app.core.config import Settings
from app.core.errors import AppError
from app.services.storage_service import (
    LocalStorageBackend,
    S3StorageBackend,
    generate_storage_key,
    get_storage_backend,
)
from tests.fixtures.generate_resumes import (
    build_broken_pdf,
    build_empty_pdf,
    build_encrypted_pdf,
    build_not_a_pdf,
    build_scanned_pdf,
    build_single_column_pdf,
    build_too_many_pages_pdf,
    build_two_column_pdf,
)


def test_storage_backend_random_keys_roundtrip_and_traversal_block(tmp_path):
    store = LocalStorageBackend(tmp_path)
    key = generate_storage_key()
    assert re.match(r"^[a-f0-9]{32}\.pdf$", key)

    store.save(key, b"%PDF-1.7 test")
    assert store.exists(key) is True
    assert store.read(key) == b"%PDF-1.7 test"

    store.delete(key)
    assert store.exists(key) is False
    # Deleting again is idempotent
    store.delete(key)

    with pytest.raises(AppError) as exc:
        store.save("../escape.pdf", b"bad")
    assert exc.value.code == "INVALID_STORAGE_KEY"


def test_s3_storage_adapter_reports_unconfigured_honestly():
    cfg = Settings(storage_backend="s3", s3_bucket="", s3_access_key_id="", s3_secret_access_key="")
    backend = get_storage_backend(cfg)
    assert isinstance(backend, S3StorageBackend)
    with pytest.raises(AppError) as exc:
        backend.save(generate_storage_key(), b"%PDF-1.7")
    assert exc.value.status_code == 503
    assert exc.value.code == "STORAGE_NOT_CONFIGURED"


def test_text_cleaner_and_section_parser():
    raw = "Header Line\n\nPRO-\nFESSIONAL\nSUMMARY\n• Built APIs with   Python.\n"
    cleaned = clean_resume_text(raw)
    assert "devel-\nopment" not in clean_resume_text("devel-\nopment")
    assert "development" in clean_resume_text("devel-\nopment")
    assert "- Built APIs with Python." in cleaned

    deduped = clean_pages(
        [
            "Repeat Header\nBody page 1\nFooter Line",
            "Repeat Header\nBody page 2\nFooter Line",
            "Repeat Header\nBody page 3\nFooter Line",
        ]
    )
    assert "Repeat Header" not in deduped
    assert "Footer Line" not in deduped

    parsed = parse_resume_sections(
        "Jordan Example\njordan@invalid.test\n\nSUMMARY\nBackend dev.\n\n"
        "EXPERIENCE\nEngineer\n\nSKILLS\nPython, FastAPI\n\nEDUCATION\nB.S. CS\n\nPROJECTS\nDemo"
    )
    assert parsed["detected_headings"] == ["summary", "experience", "skills", "education", "projects"]
    assert "Backend dev." in parsed["summary"]
    assert parsed["contact_detected"]["email"] == "jordan@invalid.test"


def test_filename_sanitization():
    assert sanitize_display_filename(r"..\..\evil\my_resume.pdf") == "my_resume.pdf"
    assert sanitize_display_filename("") == "resume.pdf"
    assert len(sanitize_display_filename("a" * 300 + ".pdf")) == 255


def test_pdf_validator_rejects_empty_oversize_non_pdf_broken_encrypted_and_many_pages():
    with pytest.raises(EmptyPdfError):
        validate_pdf_bytes(build_empty_pdf(), filename="empty.pdf")

    with pytest.raises(FileTooLargeError):
        validate_pdf_bytes(b"%PDF-1.7" + b"x" * (6 * 1024 * 1024), filename="huge.pdf", max_size_mb=5)

    with pytest.raises(InvalidPdfSignatureError):
        validate_pdf_bytes(build_not_a_pdf(), filename="not_a_pdf.pdf")

    with pytest.raises(CorruptPdfError):
        validate_pdf_bytes(build_broken_pdf(), filename="broken.pdf")

    with pytest.raises(EncryptedPdfError):
        validate_pdf_bytes(build_encrypted_pdf(), filename="encrypted.pdf")

    with pytest.raises(TooManyPagesError):
        validate_pdf_bytes(build_too_many_pages_pdf(16), filename="long.pdf", max_pages=15)


def test_extraction_single_column_two_column_and_scanned():
    single = extract_pdf_text(build_single_column_pdf())
    assert single.extraction_method == "pymupdf"
    assert single.layout_hint == "single_column"
    assert single.scanned_pages == []
    sections = parse_resume_sections(single.cleaned_text)
    assert "Jordan Example" in single.cleaned_text
    assert "experience" in sections["detected_headings"]
    assert "skills" in sections["detected_headings"]

    two_col = extract_pdf_text(build_two_column_pdf())
    assert two_col.extraction_method == "pymupdf"
    assert two_col.layout_hint == "two_column"
    # Left column (SKILLS/EDUCATION) appears before right column (EXPERIENCE)
    assert two_col.cleaned_text.index("SKILLS") < two_col.cleaned_text.index("EXPERIENCE")

    scanned_bytes = build_scanned_pdf()
    if is_ocr_available():
        scanned = extract_pdf_text(scanned_bytes)
        assert scanned.scanned_pages == [0]
        assert scanned.extraction_method == "tesseract_ocr"
        assert "Jordan" in scanned.cleaned_text
    else:
        with pytest.raises(OcrUnavailableError):
            extract_pdf_text(scanned_bytes)


def _register_and_headers(client: TestClient, email: str) -> dict[str, str]:
    resp = client.post(
        "/api/v1/auth/register",
        json={"email": email, "full_name": "Fixture Tester", "password": "StrongPassword!2026"},
    )
    assert resp.status_code == 201, resp.text
    return {"Authorization": f"Bearer {resp.json()['access_token']}"}


def test_api_upload_preview_download_isolation_and_delete(client: TestClient, tmp_path):
    from app.services.storage_service import storage_dependency

    store = LocalStorageBackend(tmp_path)
    client.app.dependency_overrides[storage_dependency] = lambda: store

    try:
        headers_a = _register_and_headers(client, "uploader_a@example.com")
        headers_b = _register_and_headers(client, "uploader_b@example.com")

        # Reject non-PDF disguised with .pdf extension
        bad = client.post(
            "/api/v1/resumes/upload",
            headers=headers_a,
            files={"file": ("fake.pdf", build_not_a_pdf(), "application/pdf")},
        )
        assert bad.status_code == 415
        assert bad.json()["error"]["code"] == "UNSUPPORTED_MEDIA_TYPE"

        # Upload valid single-column fictional resume
        up = client.post(
            "/api/v1/resumes/upload",
            headers=headers_a,
            files={"file": ("../../jordan.pdf", build_single_column_pdf(), "application/pdf")},
        )
        assert up.status_code == 201, up.text
        data = up.json()
        resume_id = data["id"]
        assert data["original_filename"] == "jordan.pdf"
        assert data["status"] == "completed"
        assert data["extraction_method"] == "pymupdf"

        # Preview returns structured sections
        prev = client.get(f"/api/v1/resumes/{resume_id}/preview", headers=headers_a)
        assert prev.status_code == 200
        assert "experience" in prev.json()["sections"]["detected_headings"]

        # Authenticated download sets attachment + nosniff
        dl = client.get(f"/api/v1/resumes/{resume_id}/file", headers=headers_a)
        assert dl.status_code == 200
        assert "attachment" in dl.headers.get("content-disposition", "")
        assert dl.headers.get("x-content-type-options") == "nosniff"
        assert dl.content.startswith(b"%PDF-")

        # User B cannot preview, download, reprocess, or delete User A's resume (404)
        assert client.get(f"/api/v1/resumes/{resume_id}/preview", headers=headers_b).status_code == 404
        assert client.get(f"/api/v1/resumes/{resume_id}/file", headers=headers_b).status_code == 404
        assert client.post(f"/api/v1/resumes/{resume_id}/reprocess", headers=headers_b).status_code == 404
        assert client.delete(f"/api/v1/resumes/{resume_id}", headers=headers_b).status_code == 404

        # Upload scanned PDF -> needs_ocr (when Tesseract missing) or completed (when installed)
        scan_up = client.post(
            "/api/v1/resumes/upload",
            headers=headers_a,
            files={"file": ("scanned.pdf", build_scanned_pdf(), "application/pdf")},
        )
        assert scan_up.status_code == 201
        if is_ocr_available():
            assert scan_up.json()["status"] == "completed"
            assert scan_up.json()["extraction_method"] == "tesseract_ocr"
        else:
            assert scan_up.json()["status"] == "needs_ocr"
            assert scan_up.json()["error_code"] == "OCR_UNAVAILABLE"

        # Delete removes DB row AND stored private file
        stored_before = list(tmp_path.glob("*.pdf"))
        assert len(stored_before) == 2
        deleted = client.delete(f"/api/v1/resumes/{resume_id}", headers=headers_a)
        assert deleted.status_code == 204
        assert client.get(f"/api/v1/resumes/{resume_id}", headers=headers_a).status_code == 404
        assert len(list(tmp_path.glob("*.pdf"))) == 1
    finally:
        client.app.dependency_overrides.pop(storage_dependency, None)
