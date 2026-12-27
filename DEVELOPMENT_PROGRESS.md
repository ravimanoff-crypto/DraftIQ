# Development Progress

## Current Phase: Phase 14 — Deployment Configuration (Option A `$0/mo` Ready; **Live Deploy & URL Verification Pending Account Setup**)

Last updated: `2026-12-27`

> **Honesty notice (Rule 6 & Rule 11):** `30/30` Vitest tests, Vite production build (`367ms`, `0` warnings), full `npm.cmd audit` (`found 0 vulnerabilities`), and static secrets/hygiene scans **passed**. Backend `pytest` (`56` functions / `73` collected cases), live endpoint latency measurements (`p50`/`p95`), `pip-audit`, Alembic migrations, and the live backend-connected E2E journey remain **NOT RUN** until `Python 3.12`, `PostgreSQL`, and `Tesseract OCR` are installed. See [docs/PHASE_13_REPORT.md](docs/PHASE_13_REPORT.md).

---

### Done (Phase 14 — Configs Ready, Not Deployed Yet)
- Approved **Option A (`$0/mo`)**: Vercel Hobby + Hugging Face Spaces CPU Basic (`16 GB` RAM Docker) + Neon Free PostgreSQL + Cloudflare R2 Free (`STORAGE_BACKEND=s3`) + optional Sentry Developer Free.
- Added pinned `boto3==1.45.8` and `sentry-sdk[fastapi]==3.1.0` to `backend/requirements.txt`.
- Added PII-scrubbing optional Sentry module [backend/app/core/monitoring.py](backend/app/core/monitoring.py) wired in `main.py` (strictly OFF when `SENTRY_DSN` is empty) and startup guard requiring R2 credentials when `APP_ENV=production` + `STORAGE_BACKEND=s3` (`config.py`).
- Created [backend/Dockerfile](backend/Dockerfile) (`python:3.12-slim`, `tesseract-ocr`, CPU PyTorch, `en_core_web_sm`, pre-cached `all-MiniLM-L6-v2`, non-root `UID 1000`, `HEALTHCHECK`, port `7860`), [backend/.dockerignore](backend/.dockerignore), LF-encoded [backend/start.sh](backend/start.sh) (`alembic upgrade head` → `uvicorn --workers 1 --proxy-headers`), [deploy/hf-space-README.md](deploy/hf-space-README.md), [frontend/vercel.json](frontend/vercel.json) (`/api/v1/*` proxy rewrite + SPA fallback + HSTS/security headers), and [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).
- Added 2 Phase 14 unit tests in `backend/tests/test_security_db_and_perf.py` (now `58` `def test_*` functions / `75` collected cases).

### Done (Phase 15)
- Rewrote [README.md](README.md) with overview, problem statement, objectives, features, exact pinned versions, Mermaid architecture + implemented **10-table** PostgreSQL ER diagram, all **38** `/api/v1` endpoints, NLP method & confidence rubric, LaTeX hybrid matching formula, setup commands, env table, curated screenshots (`docs/screenshots/*.png`, honestly separating Phase 2 sample previews from Phase 10/12 live wired app), real test results, deployment status (`Not deployed yet`), limitations, and future work.
- Added [docs/INTERVIEW_NOTES.md](docs/INTERVIEW_NOTES.md) with 21 concrete technical Q&As covering architecture, NLP, matching fairness, auth/single-flight refresh, PDF security, retention, real bugs caught, and honest gaps.

### Done (Phase 13)
- **Upload safety & non-blocking I/O:** Capped OCR pixmap rendering at `16 MP` (`_safe_render_dpi` in `ocr_engine.py`), rejected `NaN`/extreme page geometry (`> 10_000 pt` in `pdf_validator.py`), offloaded upload processing to `run_in_threadpool`, added per-user upload rate limit + early `Content-Length` `413` guard (`resources.py`).
- **Account & data deletion:** Added password-confirmed `DELETE /api/v1/auth/me` (cascades DB rows, nullifies `user_activity.user_id`, deletes private PDF files, clears cookie, rate-limited `5/min`) and wired `ProfilePage` confirmation modal (`services.js`, `AuthContext.jsx`, `ProfilePage.jsx`).
- **Data retention:** Added `retention_service.py` (CLI + admin-only `POST /api/v1/auth/admin/retention/cleanup`) and retention env flags (`7d` refresh sessions, `90d` activity, `7d` failed uploads).
- **JWT, auth & log hardening:** Locked `jwt_algorithm: Literal["HS256"]`, cleared refresh cookie on `401` in `/auth/refresh`, rate-limited `/auth/logout`, blocked `CHANGE_ME` in production `DATABASE_URL`, and added raw JWT + API/S3 key patterns to `RedactionFilter` (`logging.py`).
- **Query & pool optimizations:** Cached `get_session_factory()`, tuned PostgreSQL pool (`pool_size=10`, `max_overflow=10`, `pool_timeout=30`, `pool_recycle=1800`), deferred `extracted_text`/`sections_json` on `GET /resumes`, and added bounded pagination (`limit=50`, max `200`, `offset>=0`) to all 4 list endpoints.
- **Tests & report:** Added `5` Phase 13 backend test functions (`test_security_db_and_perf.py`) and `ProfilePage` deletion modal test (`pages.test.jsx`), wrote [docs/PHASE_13_REPORT.md](docs/PHASE_13_REPORT.md), updated `.env.example`.

### Done Previously
- **Phases 0–12:** Scaffold (`00e6e40`), design/diagrams (`762a3ce`), monochrome UI (`657a0de`), models/Alembic/auth (`fb1ece1`), PDF/OCR (`9ca0705`), spaCy NLP + taxonomy + eval (`40a64da`), JD parser + review/edit/save (`136e945`), pure hybrid matching engine (`a2b886c`), ranked roadmap + 48 live-verified HTTPS docs URLs (`3f19a9f`), full-stack wiring removing sample data (`ddff932`), QA audit + fixes + lazy splitting (`a2bb609`).

### Tests & Verification Results
- **Frontend `npm.cmd test` (Vitest `5.1.2`):** **3/3 files, 30/30 tests passed** (`9.13s`).
- **Frontend `npm.cmd run build` (Vite `8.4.6`):** **Succeeded in `367ms`**, `0` warnings (`index-B64-CSb1.js` `363.45 kB` / `117.17 kB` gzip; `ProfilePage` `4.31 kB`).
- **Frontend `npm.cmd audit` (prod + dev):** **`found 0 vulnerabilities`**.
- **Git secrets check:** `0` tracked `.env`, `.pem`, `.key`, `.pdf`, or `storage/` uploads.
- **Backend `pytest` (`73` cases), `pip-audit`, live `p50`/`p95` timings & Alembic:** **NOT RUN** — blocked on missing `Python 3.12`, `PostgreSQL`, and `Tesseract OCR`.

### Known Issues / Open Items
1. **BLOCKER:** Install `Python 3.12`, `PostgreSQL`, and `Tesseract OCR` (requires user approval per Rule 11), then run `pip-audit -r backend/requirements.txt`, `alembic upgrade head`, `pytest -v`, `python -m app.ai.evaluation`, and live endpoint latency + E2E browser checks.
2. **Harmless jsdom warning:** Recharts `ResponsiveContainer` logs `width(0)/height(0)` in jsdom tests only.
3. **Scaling note:** Swap `InMemoryRateLimiter` to Redis for multi-worker deployments.

### Remaining Tasks
- [ ] Install Python 3.12, PostgreSQL, and Tesseract OCR; run `pip-audit`, `pytest`, live latency benchmarks, and record the full E2E browser journey.
- [ ] Deployment configuration (Vercel, Render/Railway, managed PostgreSQL) when requested.
