# Development Progress

## Current Phase: Phase 12 — QA Audit, Bug Fixes, Hardening & Test Expansion (**Frontend & Static Verified; Backend Runtime Blocked on Missing Python/PG/OCR**)

Last updated: `2026-12-27`

> **Honesty notice (Rule 6 & Rule 11):** All `29/29` Vitest tests, Vite production build (`330ms`, `0` warnings), `npm.cmd audit --omit=dev` (`0` vulnerabilities), static hygiene/security scans, and responsive browser checks (`360x800`, `768x1024`, `1440x900`) **passed**. Backend `pytest` (`51` test functions / `68` collected cases across `8` files), Alembic migrations, NLP evaluation, and live backend-connected E2E tests could **not** run because `Python 3.12`, `PostgreSQL`, and `Tesseract OCR` are still not installed locally. See [docs/TEST_REPORT.md](docs/TEST_REPORT.md).

---

### Done (Phase 12)
- **Critical/High/Medium Fixes:**
  - Replaced `window.location.href` SPA navigations with React Router `useNavigate()` in `DashboardPage.jsx`, `LearningRecommendationsPage.jsx`, `SkillGapPage.jsx`, and `ResumeAnalysisPage.jsx` so internal navigation never wipes the in-memory access JWT.
  - Added collision-safe skill slug helpers ([slug.py](backend/app/core/slug.py), [slug.js](frontend/src/utils/slug.js)) so `C`, `C++`, `C#`, `F#`, `.NET`, `CI/CD`, `Node.js`, and `Next.js` never collapse during manual edits or DB sync.
  - Fixed `MatchResultsPage.jsx` refetch/state-reset bug where changing `?id=` after `Run Match` re-triggered `loadData()` and wiped `active`.
  - Hardened backend: sanitized `X-Request-ID`, added `Permissions-Policy` and production `HSTS` (`main.py`), added stale-bucket pruning to `InMemoryRateLimiter` (`rate_limit.py`), added rate limits to `/job-descriptions/parse` and `/analysis-results` (`config.py`, `resources.py`), validated `format: Literal["md", "json"]` with `nosniff`, hardened `download_resume_file` header name, added `record_activity` on `delete_analysis_result` and `delete_recommendation`, and added `extra="forbid"` to remaining request schemas.
  - Split all 13 routes with `React.lazy()` + `<Suspense>` in `frontend/src/App.jsx`, cutting the entry JS chunk from `857.44 kB` down to `363.24 kB` (`117.11 kB` gzip) with zero Vite warnings.
- **Test Gaps Filled:**
  - Added [backend/tests/test_security_db_and_perf.py](backend/tests/test_security_db_and_perf.py) (`11` test functions, including `18`-route unauth `401` matrix, slug/header/rate-limit unit tests, perf budgets, PostgreSQL CHECK/UNIQUE/CASCADE constraints, and full API E2E journey).
  - Expanded [frontend/src/test/apiClient.test.js](frontend/src/test/apiClient.test.js) (`4` tests) and [frontend/src/test/pages.test.jsx](frontend/src/test/pages.test.jsx) (`16` tests across all major pages, validation errors, modals, and `ErrorBoundary`).
- **Audit Report:** Wrote [docs/TEST_REPORT.md](docs/TEST_REPORT.md) with real verified results and clear blocked-item disclosure.

### Done Previously
- **Phases 0–10:** Scaffold (`00e6e40`), design/diagrams (`762a3ce`), monochrome UI (`657a0de`), models/Alembic/auth (`fb1ece1`), PDF/OCR (`9ca0705`), spaCy NLP + taxonomy + eval (`40a64da`), JD parser + review/edit/save (`136e945`), pure hybrid matching engine (`a2b886c`), ranked roadmap + 48 live-verified HTTPS docs URLs (`3f19a9f`), full-stack wiring removing all sample data (`ddff932`).

### Tests & Verification Results
- **Frontend `npm.cmd test` (Vitest `5.1.2`):** **3/3 files, 29/29 tests passed** (`8.51s`).
- **Frontend `npm.cmd run build` (Vite `8.4.6`):** **Succeeded in `330ms`**, `0` warnings (`index-CtVDE4-I.js` `363.24 kB` / `117.11 kB` gzip; `BarChart-PsJKKvK0.js` `413.42 kB` lazy).
- **Frontend `npm.cmd audit --omit=dev`:** **`found 0 vulnerabilities`**.
- **Live Browser Responsive QA (`http://localhost:5173`, backend offline):** Verified `360x800` Light `/`, `768x1024` & `1440x900` Dark `/login` & `/register`, and `360x800` Dark `/dashboard` → `/login` redirect; `0` overflow, `0` non-API console errors (`final_step_75.png`).
- **Backend `pytest` (`51` functions / `68` collected cases), Alembic, NLP eval & live E2E:** **NOT RUN** — blocked because `Python 3.12`, `PostgreSQL`, and `Tesseract OCR` are not installed locally.

### Known Issues / Open Items
1. **BLOCKER:** Install `Python 3.12`, `PostgreSQL`, and `Tesseract OCR` (requires user approval per Rule 11), then run `alembic upgrade head`, `pytest -v`, `python -m app.ai.evaluation`, and the live register-to-report browser journey.
2. **Harmless jsdom warning:** Recharts `ResponsiveContainer` logs `width(0)/height(0)` in jsdom tests only.
3. **Scaling note:** `InMemoryRateLimiter` is per-process; swap to Redis for multi-worker production deployments.

### Remaining Tasks
- [ ] Install Python 3.12, PostgreSQL, and Tesseract OCR; execute all `68` backend Pytest cases, Alembic migrations, NLP eval, and live E2E browser journey.
- [ ] Phase 13 / deployment prep (Vercel, Render/Railway, managed PostgreSQL) when requested.
