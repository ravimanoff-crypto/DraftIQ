# Development Progress

## Current Phase: Phase 5 — Resume Upload, Private Storage, PyMuPDF, OCR, Cleaning & Section Detection (**Code Written — Runtime Verification Blocked on Missing Python, PostgreSQL & Tesseract**)

Last updated: `2026-12-26`

> **Honesty notice (Rule 6 & Rule 11):** `Python 3.12` + `pip`, `PostgreSQL`, and `Tesseract OCR` are still not installed on this machine. No system software was installed without permission, and `pytest` / `alembic upgrade head` / live OCR have **not** been executed yet.

---

### Done (Phase 5 — Code & Synthetic Test Fixtures)
- Added pinned late-2026 dependencies in `backend/requirements.txt`: `python-multipart==0.0.37`, `PyMuPDF==2.3`, `pytesseract==0.3.13`, `Pillow==13.0.0`.
- Added pluggable private storage interface (`backend/app/services/storage_service.py`):
  - `StorageBackend` protocol (`save`, `read`, `delete`, `exists`)
  - `generate_storage_key()` returning random 32-hex `.pdf` keys (never trusts user filename)
  - `LocalStorageBackend` with strict path-traversal rejection and atomic writes
  - `S3StorageBackend` adapter (lazy `boto3` import, honest `503 STORAGE_NOT_CONFIGURED` until configured)
- Built modular PDF/OCR/NLP pipeline under `backend/app/ai/`:
  - `pdf_errors.py` — typed pipeline errors
  - `pdf_validator.py` — filename sanitization, empty check, size limit, declared MIME check, real `%PDF-` magic signature, encrypted/corrupt checks, page limit, SHA-256 hash
  - `ocr_engine.py` — safe Tesseract binary detection (`TESSERACT_CMD`, `PATH`, default Windows path) + `pymupdf.csGRAY` rendering + `pytesseract` extraction
  - `pdf_extractor.py` — two-column-aware reading-order extraction, scanned-page detection, OCR fallback (`pymupdf` | `tesseract_ocr` | `hybrid`)
  - `text_cleaner.py` — NFKC normalization, de-hyphenation, bullet normalization, control-char stripping, repeated header/footer removal
  - `section_parser.py` — heading detection (`summary`, `experience`, `education`, `skills`, `projects`, `certifications`, `contact`) + contact regex (never logged)
- Built `backend/app/services/resume_service.py` (orphan file cleanup on DB failure, `needs_ocr` vs `failed` status mapping, preview builder, delete DB + storage).
- Updated FastAPI routes & schemas (`POST /api/v1/resumes/upload`, `GET /api/v1/resumes/{id}` detail, `GET /api/v1/resumes/{id}/preview`, `GET /api/v1/resumes/{id}/file` with `attachment` + `nosniff`, `POST /api/v1/resumes/{id}/reprocess`, `DELETE /api/v1/resumes/{id}` deleting storage object, `GET /api/v1/health/ready` reporting `ocr_binary`).
- Created deterministic fictional test-resume generator (`backend/tests/fixtures/generate_resumes.py` + `README.md`) covering **single-column, two-column, scanned, broken, encrypted, empty, non-PDF, and >15-page PDFs** (zero real personal data, no binary PDFs committed).
- Wrote `backend/tests/test_pdf_pipeline.py` covering storage, validation, cleaning, section parsing, extraction on all fixtures, OCR fallback, owner isolation (`404`), and delete cleanup.

### Done Previously
- **Phase 0 (Partial):** Audit, docs, folder tree, `.gitignore`, `.env.example` (`00e6e40`).
- **Phase 1 (Complete):** 9 Mermaid diagrams, API spec, error handling, trade-offs, feature matrix (`762a3ce`).
- **Phase 2 (Complete):** Monochrome UI (12 components, 13 pages, 25/25 Vitest, Vite build, browser QA screenshots at 360px/768px/1440px in light & dark) (`657a0de`).
- **Phase 4 (Code Complete, runtime pending):** 10 SQLAlchemy models + `0001_initial_schema.py` migration, Argon2id/JWT/rotating refresh cookie auth, rate limiting, cross-domain token strategy, isolation tests (`fb1ece1`).

### Tests & Verification Results
- **Not run yet:** `pytest` requires `Python 3.12` (+ `PyMuPDF`, `Pillow`, `pytesseract`), PostgreSQL for integration tests, and `Tesseract OCR` binary for live scanned-PDF OCR verification.

### Known Issues / Open Items
1. **BLOCKER:** `Python 3.12` + `pip`, `PostgreSQL`, and `Tesseract OCR` remain uninstalled on this machine.
2. **Double-check `test_pdf_pipeline.py` dependency override:** Uses `client.app.dependency_overrides[get_storage_backend]` which works in FastAPI — verify once `pytest` executes.
3. **Sync extraction in MVP:** Phase 5 runs extraction inside the upload request (bounded by 5 MB / 15 pages); move to background worker in scaling phase if multi-page OCR causes gateway timeouts.

### Remaining Tasks
- [ ] Install Python 3.12, PostgreSQL 16 (or managed DB URL), and Tesseract OCR.
- [ ] Run `alembic upgrade head`, generate synthetic fixtures, run full `pytest -v`, verify `/docs`, and export Postman collection.

### Next Phase
- Once tools are installed and Phase 4 + 5 tests pass, stop for approval before starting the skill-extraction, matching, and learning-path AI engine.
