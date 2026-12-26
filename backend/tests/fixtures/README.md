# Fictional Test Resume Fixtures

All test resumes in this folder are **100% synthetic and fictional** — generated deterministically by `generate_resumes.py` so no real personal resume data or binary PDFs are ever committed to Git (`.gitignore` excludes `*.pdf`).

| Generated File | Purpose |
| --- | --- |
| `single_column.pdf` | Clean 1-column backend resume (`Jordan Example` at `ExampleTech Labs`) |
| `two_column.pdf` | 2-column layout (`Riley Placeholder` at `DemoCorp`) testing column reading order |
| `scanned.pdf` | Rasterized image-only PDF with zero selectable text layer (triggers scanned-page detection & Tesseract OCR fallback) |
| `broken.pdf` | Valid `%PDF-` signature followed by corrupted binary garbage (tests `PDF_CORRUPT`) |
| `encrypted.pdf` | AES-256 password-protected PDF (tests `PDF_ENCRYPTED`) |
| `empty.pdf` | Zero-byte file (tests `EMPTY_FILE`) |
| `not_a_pdf.pdf` | Plain text disguised with `.pdf` extension (tests `UNSUPPORTED_MEDIA_TYPE`) |
| `too_many_pages.pdf` | 16-page PDF exceeding default 15-page limit (tests `PDF_TOO_MANY_PAGES`) |

## Generate Locally (after installing Python 3.12 + `backend/requirements.txt`)

```powershell
Set-Location "p:\DraftIQ\backend"
.\.venv\Scripts\python.exe -m tests.fixtures.generate_resumes --out tests/fixtures/generated
```
