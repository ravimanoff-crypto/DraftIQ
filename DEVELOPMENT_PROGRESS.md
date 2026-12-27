# Development Progress

## Current Phase: Phase 10 — Full-Stack API Integration (**Frontend + Backend Wiring Complete; Live E2E Browser Recording Blocked on Missing Python/PG/OCR**)

Last updated: `2026-12-27`

> **Honesty notice (Rule 6 & Rule 11):** All sample data has been **removed** from the app and replaced with real API calls through one Axios client (`withCredentials`, in-memory access JWT, single-flight token refresh). All `16/16` Vitest tests, Vite build, and live frontend checks (`Landing` offline status, `/dashboard` → `/login` redirect, dark mode, inline validation errors) **passed**. The live end-to-end backend journey (`register → upload → match → final report`) could **not** run yet because `Python 3.12`, `PostgreSQL`, and `Tesseract OCR` are still not installed locally.

---

### Done (Phase 10)
- **Backend end-to-end wiring:**
  - Added `backend/app/services/analysis_service.py` connecting Phase 8 (`score_resume_job_match`) + Phase 9 (`generate_learning_roadmap` + `explain_match_and_roadmap` with LLM off by default) and persisting `AnalysisResult` + ranked `Recommendation` rows atomically.
  - Added `POST /api/v1/analysis-results`, `GET /api/v1/analysis-results/{id}/roadmap`, `GET /api/v1/analysis-results/{id}/export?format=md|json`, and filtered `GET /api/v1/recommendations?analysis_result_id=` in `backend/app/routes/resources.py`.
  - Added `allow_tfidf_only_fallback=False` and `embedding_model_name` in `backend/app/core/config.py` (fails loudly with `503 MODEL_UNAVAILABLE` rather than hiding missing models).
- **Frontend single Axios client & auth:**
  - Upgraded `frontend/src/api/client.js` (in-memory access JWT only, `X-Requested-With: DraftIQ`, `withCredentials: true`, **single-flight `POST /auth/refresh` interceptor**).
  - Created `frontend/src/api/services.js` (`systemApi`, `authApi`, `resumesApi`, `jobsApi`, `analysisApi`, `recommendationsApi`, `skillsApi`).
  - Created `frontend/src/context/AuthContext.jsx` (silent refresh on mount, login, register, logout, profile update) and `frontend/src/components/ProtectedRoute.jsx`.
- **Removed ALL sample data:** Deleted `frontend/src/utils/sampleData.js`, `frontend/src/utils/jobParserPreview.js`, and `frontend/src/test/jobParser.test.jsx`. Verified zero remaining references.
- **Rewired all 13 pages** with real API calls, `Skeleton` loading states, `EmptyState`, and `ErrorState` with retry + monochrome patterned Recharts (`BarChart` with solid, diagonal-hatch, dot-grid, vertical-stripe, and outline fills + labels/legends).
- **Tests:** Added `frontend/src/test/apiClient.test.js` (concurrent `401` single-flight refresh test) and updated `frontend/src/test/pages.test.jsx` (mocking only the service boundary inside tests).

### Done Previously
- **Phases 0–9:** Scaffold (`00e6e40`), design/diagrams (`762a3ce`), monochrome UI (`657a0de`), models/Alembic/auth (`fb1ece1`), PDF/OCR (`9ca0705`), spaCy NLP + taxonomy + eval (`40a64da`), JD parser + review/edit/save + `Modal.jsx` focus fix (`136e945`), pure hybrid matching engine (`a2b886c`), ranked roadmap + 48 live-verified HTTPS docs URLs (`3f19a9f`).

### Tests & Verification Results
- **Frontend `npm.cmd test` (Vitest `5.1.2`):** **3/3 files, 16/16 tests passed** (`2.43s`).
- **Frontend `npm.cmd run build` (Vite `8.4.6`):** **Succeeded in `520ms`** (`index-CEvM84G2.css` 33.65 kB, `index-TeccV9oP.js` 857.44 kB).
- **Browser check (`http://localhost:5173`, backend offline):** Zero JS/React console errors; verified honest `"Backend API Unreachable"` badge, `0` sample cards, `/dashboard` → `/login` redirect, dark theme inversion, and `/register` error states (`phase-10-browser-check.md`).
- **Full live E2E browser journey (register → final report) & backend `pytest`:** **NOT RUN** — blocked because `Python 3.12`, `PostgreSQL`, and `Tesseract OCR` are not installed locally.

### Known Issues / Open Items
1. **BLOCKER:** Install `Python 3.12`, `PostgreSQL 16` (or cloud DB URL), and `Tesseract OCR` to run Alembic migrations, full `pytest` suite, precision/recall eval, and record the complete live browser journey.
2. **Bundle size warning (>500 kB):** `857.44 kB` JS bundle — add `React.lazy` code-splitting in hardening phase.

### Remaining Tasks
- [ ] Install tools, run `alembic upgrade head`, start FastAPI + Vite, run full `pytest`, and record the complete live browser journey (register → upload PDF → NLP extract/edit → parse/save JD → run match → inspect gaps/roadmap → export report → history → logout).
- [ ] Run hardening/security/accessibility/deployment prep when requested.
