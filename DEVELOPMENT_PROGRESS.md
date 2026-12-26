# Development Progress

## Current Phase: Phase 4 — Database Models, Alembic Migrations, Auth & Isolation (**Code Written — Runtime Verification Blocked on Missing Python & PostgreSQL**)

Last updated: `2026-12-26`

> **Honesty notice (Rule 6 & Rule 11):** `Python 3.12` + `pip`, `PostgreSQL`, and `Tesseract OCR` are **still not installed** on this machine (re-checked PATH, registry PATH, and standard Windows install directories). I did **not** install system software without permission, and I have **not** run `alembic upgrade head` or `pytest` yet.

---

### Done (Phase 4 — Code & Design)
- Created pinned `backend/requirements.txt` (late-2026 PyPI verified versions: `fastapi==0.168.5`, `uvicorn[standard]==0.58.0`, `pydantic==2.14.4`, `pydantic-settings==2.16.4`, `sqlalchemy==2.0.59`, `alembic==1.20.1`, `psycopg[binary]==3.3.11`, `PyJWT==2.15.1`, `pwdlib[argon2]==0.4.2`, `argon2-cffi==25.1.0`, `pytest==9.2.0`, `httpx==0.29.0`).
- Created minimal FastAPI core required by Phase 4 (`app/main.py`, `app/core/config.py`, `app/core/database.py`, `app/core/errors.py`, `app/core/logging.py`, `app/core/security.py`, `app/core/rate_limit.py`).
- Created SQLAlchemy 2.0 ORM models + explicit Alembic initial migration (`backend/alembic/versions/0001_initial_schema.py`) for all **9 requested tables + `refresh_sessions`**:
  - `users`, `refresh_sessions`, `skills`, `resumes`, `resume_skills`, `job_descriptions`, `job_skills`, `analysis_results`, `recommendations`, `user_activity`
  - Includes PKs, FKs (`CASCADE`/`RESTRICT`/`SET NULL`), `CHECK` constraints (role, theme, status, confidence 0..1, scores 0..100, positive weight/hours, owner-or-sample invariants), `UNIQUE` constraints, case-insensitive `UNIQUE(lower(email))` index, and query indexes.
- Implemented Argon2id password hashing, 15-min JWT access tokens, 256-bit opaque rotating refresh tokens (SHA-256 hashed in DB + **family reuse detection**), `HttpOnly` cookie helpers (supporting both same-site proxy and `SameSite=None; Secure; Partitioned` fallback), `Origin` + `X-Requested-With: DraftIQ` CSRF guard, sliding-window auth rate limiting, role dependency (`require_role("admin")`), and safe log redaction.
- Implemented routes: `/api/v1/health*`, `/api/v1/auth/{register,login,refresh,logout,me,admin/ping}`, and owner-scoped protected CRUD routes for `resumes`, `job-descriptions`, `analysis-results`, and `recommendations` (returning `404` on non-owned IDs and `403` on read-only sample edits).
- Documented cross-domain token strategy in `docs/cross-domain-token-strategy.md`.
- Wrote unit tests (`backend/tests/test_security_and_logging.py`) and PostgreSQL integration/isolation tests (`backend/tests/test_auth_and_isolation.py` proving user A cannot read, change, or delete user B's data).
- Updated `.env.example` with `COOKIE_PARTITIONED`, `COOKIE_DOMAIN`, `REQUIRE_CSRF_HEADER_FOR_COOKIE_AUTH`, and `TEST_DATABASE_URL`.

### Done Previously
- **Phase 0 (Partial):** OS/tool audit, compatibility notes, Windows setup guide, folder scaffold, `.gitignore`, `.env.example`, `README.md`, commit `00e6e40`.
- **Phase 1 (Complete):** 9 Mermaid diagrams, API spec, error handling, trade-offs, feature matrix, roadmap (`762a3ce`).
- **Phase 2 (Complete):** Monochrome design tokens, 12 UI components, 13 pages, 25/25 Vitest passing, Vite build passing, browser QA screenshots at 360px/768px/1440px in light & dark (`657a0de`).
- **Phase 3 (Skipped / pending):** No virtual environment or Postman export run yet because Python 3.12 is missing; core FastAPI/CORS/error/logging/health pieces needed for Phase 4 are now written.

### Tests & Verification Results
- **Not run yet:** `pytest`, `alembic upgrade head`, and live `/docs` check require `Python 3.12` (and PostgreSQL for migrations + integration tests).
- Static self-check performed on Python files (balanced syntax check/review & `git status`).

### Known Issues / Open Items
1. **BLOCKER:** `Python 3.12` + `pip` and `PostgreSQL` (local or managed URL) must be installed/provided to create `.venv`, run `alembic upgrade head`, verify `/docs`, export Postman collection, and execute `pytest`.
2. **Tesseract OCR** remains missing (needed in scanned PDF OCR phase).
3. **Schema alignment note:** Phase 4 uses the user's exact table names (`job_descriptions`, `analysis_results`, `recommendations`, `user_activity`, plus `refresh_sessions`), superseding the Phase 1 draft names (`jobs`, `resume_analyses`, `matches`, `match_skill_gaps`, `learning_resources`, `audit_logs`).
4. **Rate limiter** is in-memory for MVP single-instance dev/deploy; swap to Redis for multi-instance production scaling.

### Remaining Tasks
- [ ] Install Python 3.12 + PostgreSQL (or provide managed PostgreSQL `DATABASE_URL` + `TEST_DATABASE_URL`).
- [ ] Create `backend/.venv`, install `backend/requirements.txt`, run `alembic upgrade head`, run `pytest`, confirm `/docs`, and export Postman collection.
- [ ] Align `docs/diagrams.md`, `docs/api-specification.md`, and `docs/feature-matrix.md` to the finalized Phase 4 table names if desired.

### Next Phase
- First run & verify Phase 4 migrations + Pytest suite once Python 3.12 & PostgreSQL are available, then stop for approval before starting the PDF/OCR/AI pipeline or frontend auth integration.
