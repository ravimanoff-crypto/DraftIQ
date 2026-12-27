# Development Progress

## Current Phase: Phase 7 — Job Description Parsing, Review/Edit & Save Flow (**Frontend Tests Passed — Backend Runtime Blocked on Missing Python/PG/OCR**)

Last updated: `2026-12-27`

> **Honesty notice (Rule 6 & Rule 11):** `Python 3.12` + `pip`, `PostgreSQL`, and `Tesseract OCR` are still not installed locally. Backend `pytest` and Alembic migrations (`0001`, `0002`) have **not** been executed yet. All frontend Vitest tests and production build ran for real and passed.

---

### Done (Phase 7)
- Added Alembic migration `backend/alembic/versions/0002_job_parsed_json.py` + `JobDescription.parsed_json` (`JSONB`) so reviewed education, experience, responsibilities, certifications, and keywords persist cleanly alongside `job_skills`.
- Built standalone JD NLP extractor `backend/app/ai/job_nlp.py` **reusing the exact resume `skill_taxonomy.json` and spaCy `PhraseMatcher` guards** (`Java != JavaScript`, `C`/`C++`/`C#`/`R` distinct, `JS -> JavaScript`, decoy prose blocked). Extracts:
  - `mandatory_skills` (`required`, weight `1.0`) vs `preferred_skills` (`preferred`, weight `0.6`), promoting skills found in both to mandatory.
  - `education` (with `required`/`preferred` tag & evidence), `experience` (`min_years`, `max_years`, `level_hint`), `responsibilities`, `certifications`, and frequency-ranked `keywords`.
- Added `backend/app/services/job_service.py` syncing reviewed skills into `skills` + `job_skills` atomically.
- Updated `backend/app/schemas/resources.py` and `backend/app/routes/resources.py`:
  - `POST /api/v1/job-descriptions/parse` (preview-before-save; writes nothing to DB)
  - `POST /api/v1/job-descriptions` (saves reviewed/edited fields + `job_skills` rows)
  - `PATCH /api/v1/job-descriptions/{id}` (re-extracts or persists user-reviewed edits & resyncs `job_skills`, owner-only `404`, sample templates read-only `403`).
- Wrote varied JD Pytest suite `backend/tests/test_job_nlp.py` (backend, frontend JS/TS, systems C/C++/C#, data science R with decoys, unstructured JD, promotion rule, and parse -> review/edit -> save + cross-user `404` isolation API test).
- Upgraded `frontend/src/pages/JobDescriptionPage.jsx` with a full **3-step Paste → Extract → Review & Edit → Save** modal workflow (swap skills between Mandatory ↔ Preferred, add/remove education, responsibilities, certifications, keywords, experience; clearly labeled `Local Preview` client parser `frontend/src/utils/jobParserPreview.js` until backend runs).
- Added Vitest tests in `frontend/src/test/jobParser.test.jsx` and expanded `frontend/src/test/pages.test.jsx`.
- **Real bug caught & fixed by Vitest:** In `frontend/src/components/Modal.jsx`, `[open, onClose]` dependencies caused inline `onClose` callbacks to re-trigger the auto-focus timer on every keystroke and jump focus onto the `X` close button (so typing Space closed the modal). Changed to `onCloseRef` + `[open]` dependency and prioritized focusing form inputs over the close button.

### Done Previously
- **Phase 0 (Partial):** Audit, docs, folder tree, `.gitignore`, `.env.example` (`00e6e40`).
- **Phase 1 (Complete):** 9 Mermaid diagrams, API spec, error handling, trade-offs, feature matrix (`762a3ce`).
- **Phase 2 (Complete):** Monochrome UI (12 components, 13 pages, browser QA screenshots) (`657a0de`).
- **Phase 4 (Code Complete, runtime pending):** 10 SQLAlchemy models, `0001_initial_schema.py`, Argon2id/JWT/refresh cookies, rate limiting, isolation tests (`fb1ece1`).
- **Phase 5 (Code Complete, runtime pending):** PDF validation, storage interface, PyMuPDF/OCR pipeline, cleaner, section parser, fictional fixture generator (`9ca0705`).
- **Phase 6 (Frontend verified; backend runtime pending):** `skill_taxonomy.json` (60 skills), spaCy `PhraseMatcher` NLP, confidence rubric, 8-resume eval set, correction API & UI (`40a64da`).

### Tests & Verification Results
- **Frontend `npm.cmd test` (Vitest `5.1.2`):** **3/3 files, 30/30 tests passed** (`jobParser.test.jsx`, `components.test.jsx`, `pages.test.jsx`).
- **Frontend `npm.cmd run build` (Vite `8.4.6`):** **Passed** (see end-of-phase report for exact timing/sizes).
- **Backend `pytest` & `alembic upgrade head`:** **NOT RUN** — blocked because `Python 3.12`, `PostgreSQL`, and `Tesseract OCR` are not installed locally.

### Known Issues / Open Items
1. **BLOCKER:** `Python 3.12` + `pip`, `PostgreSQL`, and `Tesseract OCR` remain uninstalled locally.
2. **Local preview JD parser:** `frontend/src/utils/jobParserPreview.js` mirrors a subset of the backend taxonomy for immediate preview; authoritative parsing runs via `POST /api/v1/job-descriptions/parse` once the backend runs.

### Remaining Tasks
- [ ] Install Python 3.12, PostgreSQL 16 (or cloud DB), and Tesseract OCR.
- [ ] Run `alembic upgrade head` (`0001` + `0002`), `python -m app.ai.evaluation`, and full `pytest -v`.

### Next Phase
- Once approved, build the **hybrid explainable matching engine** (`scikit-learn` TF-IDF + `Sentence Transformers` semantic embeddings + weighted mandatory/preferred skill coverage) and prioritized gap-to-learning-path generator.
