# DraftIQ — Phase 12 QA & Coverage Audit Report

Date: `2026-12-27`  
Git baseline audited: `ddff932` (Phase 10)  
Environment: Windows 11 (`10.0.26300`, PowerShell `5.1`), `node v26.15.1`, `npm.cmd 11.21.3`, `git 2.56.1.windows.2`.

> **Honesty notice (Rule 6 & Rule 11):** Every command and pass count under **Executed & Passed** was run directly in this workspace and observed. `Python 3.12`, `PostgreSQL`, and `Tesseract OCR` are **not installed** locally, so all `pytest` backend runs, Alembic migrations, NLP precision/recall evaluation, and live backend-connected E2E browser flows remain **NOT RUN**. No backend test results are fabricated or estimated.

---

## 1. Coverage Matrix (All 11 Audit Areas)

| Area | Automated Suite / Check | Status | Notes |
| --- | --- | --- | --- |
| **Unit (Frontend)** | `frontend/src/test/apiClient.test.js`, `components.test.jsx` | **PASSED (`13/13`)** | Single-flight refresh, failed refresh clearing token + callback, error normalization, collision-safe `slugifySkill`, all reusable monochrome UI primitives. |
| **Unit (Backend)** | `backend/tests/test_security_and_logging.py`, `test_security_db_and_perf.py` (no-DB tests) | **WRITTEN — NOT RUN** | Argon2id round-trip, token expiry/hashing, log redaction, rate-limiter pruning, `slugify_skill`, attachment filename sanitizer. Blocked on Python 3.12. |
| **Integration (API E2E)** | `backend/tests/test_security_db_and_perf.py::test_full_api_journey_end_to_end` | **WRITTEN — NOT RUN** | Register → PDF upload → NLP extract → parse JD → save reviewed JD → match → roadmap → export MD/JSON → reject invalid `?format=exe` → audit log check → delete → malformed UUID `422` → logout. Blocked on Python 3.12 + PostgreSQL. |
| **API (Routes & Schemas)** | `36` FastAPI routes (`auth.py`: 7, `health.py`: 2, `resources.py`: 27); `18`-route unauth `401` matrix | **WRITTEN — NOT RUN** | Added `extra="forbid"` across request schemas, `Literal["md", "json"]` on export, rate limiting on `/job-descriptions/parse` and `/analysis-results`, and `record_activity` on destructive deletes. |
| **Frontend (Pages & Flows)** | `frontend/src/test/pages.test.jsx` | **PASSED (`16/16`)** | Covers Landing, ProtectedRoute redirect, Register validation/`409`/success, Login `401`/success, Dashboard SPA navigation & ErrorState, ResumeUpload validation/`needs_ocr`, ResumeAnalysis `C++`→`cpp` edit/save, JobDescription parse/swap/save, MatchResults exact vs related + policy notice, SkillGap Mandatory filter, LearningRecommendations category grouping + `https://`/`rel="noreferrer noopener"`, History search & delete modal, Profile update & logout, Settings readiness & theme toggle, `ErrorBoundary`. |
| **Database (PostgreSQL)** | `backend/alembic/versions/0001_initial_schema.py`, `0002_job_parsed_json.py`; `test_postgres_check_and_unique_constraints`, `test_user_delete_cascades_resources_and_nullifies_activity` | **WRITTEN — NOT RUN** | Tests role/theme checks, case-insensitive email unique index, negative file size, orphan non-sample JD, `confidence > 1`, duplicate `(resume_id, skill_id)`, `overall_score > 100`, `CASCADE` delete vs `user_activity.user_id SET NULL`. Blocked on PostgreSQL. |
| **NLP (Resume & Job)** | `backend/tests/test_nlp_extraction.py`, `test_job_nlp.py`, `eval/labelled_resumes.json` | **WRITTEN — NOT RUN** | Blocked on Python 3.12 + spaCy. Static review caught and fixed punctuation slug collisions (`C`, `C++`, `C#`, `F#`, `.NET`, `CI/CD`, `Node.js`, `Next.js`). |
| **Matching Engine** | `backend/tests/test_matching_engine.py`, `test_roadmap_and_resources.py` | **WRITTEN — NOT RUN** | Pure zero-web/DB module verified by AST test; `48` curated HTTPS URLs were live-checked `HTTP 200` in Phase 9. Runtime blocked on Python 3.12. |
| **Auth & Isolation** | `backend/tests/test_auth_and_isolation.py` | **WRITTEN — NOT RUN** | Refresh rotation, reuse detection revoking token family, `Origin` + CSRF header checks, admin RBAC, User A vs User B `404` isolation. |
| **Security & Hygiene** | Static scan, `npm.cmd audit --omit=dev`, Git tracked-file check, backend security hardening | **PARTIAL (Static & npm PASSED; runtime NOT RUN)** | `0` production npm vulnerabilities; `0` tracked secrets/`.env`/PDFs/uploads; `target="_blank"` uses `rel="noreferrer noopener"`. Runtime security-header/HSTS/unauth `401` tests written, blocked on Python 3.12. |
| **Responsive & Theme QA** | Live browser (`http://localhost:5173`, offline backend mode) | **PASSED** | Checked `360x800` Light Landing, `768x1024` Dark `/login` & `/register`, `1440x900` Dark `/login` & `/register`, and `360x800` Dark `/dashboard` → `/login` redirect. `0` horizontal overflow (`didScrollHoriz: false`), `0` stuck skeletons, `0` non-API JS console errors, pure monochrome tokens verified. |
| **Performance** | `vite build` bundle analysis + backend perf budget smoke test | **Frontend PASSED; Backend NOT RUN** | `React.lazy` + `Suspense` reduced entry JS bundle from **`857.44 kB`** to **`363.24 kB`** (`117.11 kB` gzip) and eliminated Vite's `>500 kB` chunk warning. Backend perf budget test (`NLP < 2.5s`, `JD < 1.5s`, `Match < 0.5s`, `Roadmap < 0.2s`, `1000` rate-limit checks `< 0.2s`) blocked on Python 3.12. |

Backend test inventory: **`51` `def test_*` functions across `8` test files** (`test_auth_and_isolation.py`: 3, `test_job_nlp.py`: 7, `test_matching_engine.py`: 6, `test_nlp_extraction.py`: 7, `test_pdf_pipeline.py`: 7, `test_roadmap_and_resources.py`: 4, `test_security_and_logging.py`: 6, `test_security_db_and_perf.py`: 11 — including 18-case parametrization = **`68` collected test cases**).

---

## 2. Issues Found & Fixed in Phase 12

| Severity | Area | Finding | Fix Applied |
| --- | --- | --- | --- |
| **HIGH** | Frontend Auth / SPA | `DashboardPage`, `LearningRecommendationsPage`, `SkillGapPage`, and `ResumeAnalysisPage` used `window.location.href = '/...'` for internal links, causing full page reloads that wiped the in-memory access JWT. | Replaced all 4 with React Router `useNavigate()` (`ErrorBoundary` keeps reload for crash recovery). |
| **HIGH** | Full-Stack Skill Data | Naive slugifiers (`[^a-z0-9]+ -> '-'`) collapsed `C`, `C++`, and `C#` into `"c"` (or `"c-"`), risking DB uniqueness conflicts and wrong match joins on manual edits. | Added canonical [slug.py](file:///p:/DraftIQ/backend/app/core/slug.py) (`resume_service.py`, `job_service.py`, `analysis_service.py`) and [slug.js](file:///p:/DraftIQ/frontend/src/utils/slug.js) (`ResumeAnalysisPage.jsx`, `JobDescriptionPage.jsx`). Verified by unit + page tests. |
| **HIGH** | Frontend UX / State | `MatchResultsPage.jsx` put `activeIdParam` inside `loadData`'s `useCallback` dependency, so calling `setParams({ id: result.id })` after `Run Match` immediately re-triggered all 3 API fetches, flashed the loading skeleton, and could clear `active`. Caught by Phase 12 Vitest run. | Split initial data fetch from `?id=` selection effect and used `{ replace: true }` when updating URL after running a match. |
| **MEDIUM** | Backend Security | Client-supplied `X-Request-ID` was echoed and logged unsanitized (log-injection risk); production lacked `Strict-Transport-Security` and `Permissions-Policy`. | Sanitized incoming `X-Request-ID` via `^[A-Za-z0-9._-]{1,64}$`, added `Permissions-Policy`, and added `HSTS` when `app_env == "production"` in [main.py](file:///p:/DraftIQ/backend/app/main.py). |
| **MEDIUM** | Backend Security / DoS | `InMemoryRateLimiter` never deleted empty dict keys (unbounded memory growth under spray attacks); `/job-descriptions/parse` and `/analysis-results` lacked rate limits. | Added empty-key removal + periodic stale-bucket pruning in [rate_limit.py](file:///p:/DraftIQ/backend/app/core/rate_limit.py) and added rate limits (`30/min` parse, `20/min` analysis) in [config.py](file:///p:/DraftIQ/backend/app/core/config.py) & [resources.py](file:///p:/DraftIQ/backend/app/routes/resources.py). |
| **MEDIUM** | Backend API / Audit | `export_analysis_result` accepted arbitrary `?format=` strings and lacked `X-Content-Type-Options: nosniff`; `download_resume_file` kept non-ASCII/backslash chars; `delete_analysis_result` and `delete_recommendation` skipped `record_activity`; 4 request schemas lacked `extra="forbid"`. | Hardened `format: Literal["md", "json"]`, added `nosniff` + `_safe_attachment_filename`, added `record_activity` on both delete routes, and added `ConfigDict(extra="forbid")` to `ResumeCreateRequest`, `JobParseRequest`, `JobCreateRequest`, and `AnalysisRunRequest`. |
| **MEDIUM** | Frontend Performance | Monolithic Vite bundle was `857.44 kB` (`>500 kB` warning). | Converted all 13 routes in [App.jsx](file:///p:/DraftIQ/frontend/src/App.jsx) to `React.lazy()` + `<Suspense>` with monochrome `Skeleton` fallback. Entry chunk dropped to **`363.24 kB`** (`117.11 kB` gzip); `BarChart` chunk (`413.42 kB`) loads only on chart pages; `0` build warnings. |

---

## 3. Executed Commands & Real Output

### Frontend Tests, Production Build & Dependency Audit
- **Tests:** `Set-Location "p:\DraftIQ\frontend"; npm.cmd test`
  - **Result:** Exit `0` — **`Test Files  3 passed (3)`**, **`Tests  29 passed (29)`**, Duration **`8.51s`** (`apiClient.test.js`: 4, `components.test.jsx`: 9, `pages.test.jsx`: 16).
  - *Known harmless jsdom warning:* Recharts `ResponsiveContainer` logs `width(0) and height(0)` in jsdom tests only; real browser rendering is unaffected.
- **Build:** `Set-Location "p:\DraftIQ\frontend"; npm.cmd run build`
  - **Result:** Exit `0` — **`✓ built in 330ms`**, `0` warnings.
  - Entry assets: `dist/assets/index-DMM4LODS.css` (`33.71 kB` / `7.20 kB` gzip), `dist/assets/index-CtVDE4-I.js` (`363.24 kB` / `117.11 kB` gzip).
  - Lazy chart chunk: `dist/assets/BarChart-PsJKKvK0.js` (`413.42 kB` / `116.54 kB` gzip).
  - Route chunks: `2.40 kB` – `22.06 kB` each.
- **Dependency Audit:** `Set-Location "p:\DraftIQ\frontend"; npm.cmd audit --omit=dev`
  - **Result:** Exit `0` — **`found 0 vulnerabilities`**.

### Static Security & Hygiene Scans
- Frontend source scan (`window.location`, `dangerouslySetInnerHTML`, `innerHTML`, `eval(`, `localStorage`, `sessionStorage`, `target=`):
  - Only `ErrorBoundary.jsx` uses `window.location` for crash recovery; `ThemeContext.jsx` uses `localStorage` strictly for non-sensitive theme/a11y prefs (access token is memory-only); `LearningRecommendationsPage.jsx` uses `target="_blank" rel="noreferrer noopener"`.
- Backend source scan & Git tracked-file check:
  - Zero tracked `.env`, secrets, PDFs, or uploaded storage files; `print(` only appears in `evaluation.py` CLI summary; static import/config scan verified `main.py`, `resources.py`, `schemas/resources.py`, and shared `slugify_skill` sites cleanly.

### Live Browser Responsive & Lazy-Route QA (`http://localhost:5173`, backend offline)
- Host-verified origin: `http://localhost:5173` (no blocked origins).
- `360x800` Light `/`: lazy-loaded cleanly (`skeletonCount: 0`), `data-theme="light"`, `didScrollHoriz: false`, `0` non-API JS console errors.
- `768x1024` Dark `/login` & `/register`: `htmlBox.width = 768px`, `didScrollHoriz: false`, monochrome tokens confirmed, `MacToggle` toggled `data-theme` cleanly, `0` non-API JS console errors.
- `1440x900` Dark `/login` & `/register`: `htmlBox.width = 1440px`, `didScrollHoriz: false`, `0` non-API JS console errors.
- `360x800` Dark `/dashboard` (unauthenticated): SPA-redirected to `/login`, `htmlBox.width = 360px`, `didScrollHoriz: false`, `0` non-API JS console errors.
- Evidence screenshot (host-verified): `final_step_75.png` (`360x800` Dark `/login` after redirect).
- *Note:* `page.evaluate` is disabled in the browser worker, so widths/overflow were verified via DOM `boundingBox()` and horizontal wheel checks rather than reading `scrollWidth` directly.

---

## 4. Open / Blocked Items

1. **CRITICAL ENVIRONMENT BLOCKER (Rule 11 — requires user approval to install):** `Python 3.12`, `PostgreSQL`, and `Tesseract OCR` are still absent locally. Once installed, run:
   ```powershell
   Set-Location p:\DraftIQ\backend
   alembic upgrade head
   $env:TEST_DATABASE_URL="postgresql+psycopg://draftiq_user:PASSWORD@localhost:5432/draftiq_test"
   pytest -v
   python -m app.ai.evaluation
   ```
   Then record the live `register → upload → match → roadmap → export → logout` browser journey.
2. **Harmless jsdom warning:** Recharts `ResponsiveContainer` warns about `width(0)/height(0)` inside jsdom unit tests (does not affect real browsers).
3. **Production note:** `InMemoryRateLimiter` protects a single backend process; swap to Redis if scaling to multiple worker instances.
