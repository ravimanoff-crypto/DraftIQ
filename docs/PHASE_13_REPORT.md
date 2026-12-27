# DraftIQ — Phase 13 Security, Privacy, Retention & Performance Audit

Date: `2026-12-27`  
Git baseline audited: `a2bb609` (Phase 12)  
Environment: Windows 11 (`10.0.26300`, PowerShell `5.1`), `node v26.15.1`, `npm.cmd 11.21.3`, `git 2.56.1.windows.2`.

> **Honesty notice (Rule 6 & Rule 11):** `Python 3.12`, `PostgreSQL`, and `Tesseract OCR` are **not installed** locally, so live FastAPI endpoint latency timings (`p50`/`p95`), `pip-audit`, and the `pytest` suite (`56` functions / `73` collected cases) could **not** be executed. Every frontend check (`npm.cmd test`, `npm.cmd run build`, full `npm.cmd audit`) and static code review below reflects **real observed output** only.

---

## 1. Findings by Severity (Before vs After)

| Severity | Category | Before | After | Files Changed |
| --- | --- | --- | --- | --- |
| **HIGH** | Account & Data Deletion | No self-service account deletion endpoint or UI; deleting a user in SQL left private PDFs orphaned on disk/S3. | Added password-confirmed `DELETE /api/v1/auth/me` (rate-limited `5/min`, clears refresh cookie, cascades DB rows, nullifies `user_activity.user_id`, deletes every private PDF file after commit) plus `ProfilePage` danger zone & confirmation modal. | `schemas/auth.py`, `services/auth_service.py`, `routes/auth.py`, `services.js`, `AuthContext.jsx`, `ProfilePage.jsx` |
| **HIGH** | Data Retention | Expired/revoked `refresh_sessions`, old `user_activity` rows, and stale `failed` resume PDFs accumulated indefinitely. | Added TTL settings (`7d` sessions, `90d` activity, `7d` failed uploads), modular `cleanup_expired_data()` CLI service (`python -m app.services.retention_service`), and admin-only `POST /api/v1/auth/admin/retention/cleanup`. | `core/config.py`, `services/retention_service.py`, `routes/auth.py`, `.env.example` |
| **HIGH** | Upload Safety (DoS / PDF Bomb) | `ocr_pdf_page()` rendered any MediaBox at full DPI with zero pixel cap (a tiny 10,000 × 10,000 pt PDF could attempt a ~7.7 GB bitmap OOM); `pdf_validator.py` did not reject extreme or `NaN` page geometry. | Capped OCR pixmap at `16_000_000` pixels (~16 MB max grayscale RAM via `_safe_render_dpi`) and rejected pages outside `0 < dim <= 10_000 pt`. | `ai/ocr_engine.py`, `ai/pdf_validator.py` |
| **MEDIUM** | Slow Endpoint / Event Loop | `async def upload_resume_pdf` executed blocking PyMuPDF/OCR/DB work directly on FastAPI's event loop, lacked per-user rate limit (IP only), and didn't reject oversized `Content-Length` before multipart parsing. | Offloaded `upload_and_process_resume` to `run_in_threadpool`, added per-user upload rate limit alongside IP limit, and added early `413` check when `Content-Length > max_bytes + 1 MB`. | `routes/resources.py` |
| **MEDIUM** | Slow Endpoints / Over-Fetching | `list_resumes`, `list_jobs`, `list_analysis_results`, and `list_recommendations` had zero pagination caps; `list_resumes` transferred `extracted_text` and `sections_json` blobs despite `ResumeResponse` omitting them; `get_session_factory()` rebuilt `sessionmaker` per request; engine used default `pool_size=5` with no `pool_recycle`. | Added `defer(Resume.extracted_text)` and `defer(Resume.sections_json)` on `list_resumes`; added bounded pagination (`limit=50`, `1..200`, `offset>=0`) to all 4 list endpoints; cached `get_session_factory()` with `@lru_cache(maxsize=1)`; tuned PostgreSQL pool (`pool_size=10`, `max_overflow=10`, `pool_timeout=30`, `pool_recycle=1800`). | `routes/resources.py`, `core/database.py` |
| **MEDIUM** | JWT & Auth Hygiene | `jwt_algorithm` was an unconstrained `str`; `POST /auth/refresh` left dead revoked/expired cookies in the browser; `POST /auth/logout` had no rate limit; `validate_production_safety()` did not reject placeholder `CHANGE_ME` in `DATABASE_URL`. | Locked `jwt_algorithm: Literal["HS256"]`, cleared refresh cookie on `401` responses in `/auth/refresh`, rate-limited `/auth/logout` and `DELETE /auth/me`, and blocked `CHANGE_ME` in production `DATABASE_URL`. | `core/config.py`, `routes/auth.py` |
| **MEDIUM** | Logs & Secret Redaction | `RedactionFilter` missed raw JWTs (`eyJ...`) and `api_key`, `llm_api_key`, `s3_secret_access_key`, `secret_key` patterns. | Added raw JWT (`[REDACTED_JWT]`) and API/cloud secret-key patterns to `redact_text()`. | `core/logging.py` |

---

## 2. Full Review Checklist

| Area | Status | Evidence / Notes |
| --- | --- | --- |
| Upload safety | Hardened | Real `%PDF-` magic check, MIME allowlist, encrypted/corrupt/empty/page-limit checks, random UUID storage keys, path-traversal guard, `16 MP` OCR cap, `10_000 pt` geometry cap, `attachment` + `nosniff` downloads, `run_in_threadpool`. |
| Size limits | Hardened | `5 MB` file limit (`max_bytes + 1` bounded read + early `Content-Length` `413`), `15` page limit, `20,000` char JD limit, `200`-row max list page size. |
| Validation | Hardened | `extra="forbid"` on request schemas (incl. `DeleteAccountRequest`), `Literal["md","json"]` export format, password-confirmed account delete, `422` validation never echoes passwords. |
| JWT expiry & cookies | Hardened | 15-min HS256 access JWT (`exp`, `iat`, `jti`, `type="access"`), memory-only client storage, 7-day rotating SHA-256-hashed opaque refresh cookie (`HttpOnly`, `SameSite`, prod `Secure`, `family_id` reuse revocation), dead cookie cleared on `401`. |
| Rate limits | Hardened | Per-IP/email login, per-IP register & refresh & logout, per-IP + per-user upload, per-IP JD parse (`30/min`), per-user analysis (`20/min`), per-user account delete (`5/min`), stale-bucket pruning in `InMemoryRateLimiter`. *(Swap to Redis for multi-worker prod.)* |
| Authorization | Verified by static audit | Every private route scopes by `current_user.id` and returns `404` for non-owned IDs; admin endpoints use `require_role("admin")`. Sample JDs/catalog recs are read-only for non-admins. |
| Secrets | Verified clean | `git ls-files` confirmed `0` tracked `.env`, `.pem`, `.key`, `.pdf`, or `storage/` uploads. Prod startup rejects weak JWT secret, `COOKIE_SECURE=false`, wildcard CORS, and `CHANGE_ME` DB URL. |
| Dependency vulnerabilities | Frontend **PASSED**; Backend **NOT RUN** | Full `npm.cmd audit` (prod + dev): **`found 0 vulnerabilities`**. Python `pip-audit -r backend/requirements.txt` awaits Python 3.12 install. |
| Logs | Hardened | Redacts `Bearer`, `password`, `token`, `cookie`, `database_url`, `draftiq_refresh`, `api_key`, `llm_api_key`, `s3_secret_access_key`, `secret_key`, raw JWTs, and blocked log attributes (`extracted_text`, `resume_text`). |
| Account & data deletion | Implemented & FE tested | `DELETE /api/v1/auth/me` + `ProfilePage` modal (wrong-password error + confirmed deletion flow verified in Vitest). |
| Retention | Implemented | `retention_service.py` (CLI + admin endpoint) cleans expired `refresh_sessions`, old `user_activity`, and stale `failed` uploads + private files. |
| Endpoint measurements | Static only (**runtime NOT RUN**) | Eliminated event-loop blocking on upload, `extracted_text`/`sections_json` transfer on `list_resumes`, unbounded list payloads, and per-request `sessionmaker` allocation. Live `p50`/`p95` timing benchmark requires Python 3.12 + PostgreSQL. |

---

## 3. Before vs After Verification Results (Real Executed Outputs)

| Metric / Command | Before (Phase 12 `a2bb609`) | After (Phase 13) |
| --- | --- | --- |
| `npm.cmd test` (Vitest `5.1.2`) | `3/3` files, `29/29` passed (`8.51s`) | `3/3` files, **`30/30` passed** (`9.13s`) |
| `npm.cmd run build` (Vite `8.4.6`) | `330ms`, `index` `363.24 kB` (`117.11 kB` gzip), `0` warnings | `367ms`, `index` `363.45 kB` (`117.17 kB` gzip), `ProfilePage` `4.31 kB` (`1.87 kB` gzip), `0` warnings |
| `npm.cmd audit` (prod + dev) | `0` prod vulnerabilities (`--omit=dev`) | **`found 0 vulnerabilities`** (full audit) |
| FastAPI route count | `36` routes (`auth.py`: 7) | **`38` routes** (`auth.py`: 9 — added `DELETE /auth/me`, `POST /auth/admin/retention/cleanup`) |
| Backend test suite inventory | `51` `def test_*` (`68` collected cases) | **`56` `def test_*` (`73` collected cases)** — **NOT RUN** (Python 3.12 missing) |
| List query column over-fetch (`GET /resumes`) | `SELECT *` incl. `extracted_text` & `sections_json` | Deferred (`defer(...)`) — omitted at SQL layer |
| List endpoint page cap | Unbounded (`ALL` rows) | Default `limit=50`, hard cap `le=200` |
| Upload OCR memory cap | Unbounded (page MediaBox × DPI) | Capped at `16_000_000` px (~16 MB grayscale) & `<= 10_000 pt` |
| Live HTTP latency timings (`p50`/`p95`) & `pip-audit` | **NOT RUN** | **NOT RUN** (blocked on Python 3.12 + PostgreSQL + Tesseract OCR) |

### Commands to Complete Runtime Benchmarking Once Tools Are Installed
```powershell
Set-Location p:\DraftIQ\backend
pip-audit -r requirements.txt
alembic upgrade head
$env:TEST_DATABASE_URL="postgresql+psycopg://draftiq_user:PASSWORD@localhost:5432/draftiq_test"
pytest -v
python -m app.services.retention_service
```
