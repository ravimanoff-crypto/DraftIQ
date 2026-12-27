# Development Progress

## Current Phase: Phase 6 — Standalone spaCy PhraseMatcher NLP, Skill Taxonomy, Eval Set & Extraction Correction UI/API (**Frontend Tests Passed — Backend Runtime Blocked on Missing Python/PG/OCR**)

Last updated: `2026-12-27`

> **Honesty notice (Rule 6 & Rule 11):** `Python 3.12` + `pip`, `PostgreSQL`, and `Tesseract OCR` are still not installed locally. Exact precision/recall numbers from `app.ai.evaluation` and backend `pytest` results are **not** fabricated and will be recorded once Python 3.12 + spaCy are installed and executed. Frontend tests and production build ran for real and passed.

---

### Done (Phase 6)
- Pinned `spacy==3.8.0` (matching `en_core_web_sm==3.8.0`) in `backend/requirements.txt`.
- Created `backend/app/ai/skill_taxonomy.json` covering **60 technical & soft skills** with categories, kinds (`technical` | `soft`), synonyms (`JS` → `JavaScript`, `TS` → `TypeScript`, `k8s` → `Kubernetes`, `pg` → `PostgreSQL`, `ML`, `DL`, `NLP`, etc.), and disambiguation flags for short/ambiguous tokens (`C`, `R`, `Go`).
- Built standalone NLP extraction modules (zero HTTP/DB dependencies):
  - `backend/app/ai/confidence.py` — transparent additive confidence rubric (`0.00–0.99` auto; `1.00` reserved for `manual_edit`).
  - `backend/app/ai/skill_extractor.py` — spaCy `PhraseMatcher` (`attr="LOWER"`), tokenizer special cases (`C++`, `C#`, `F#`, `.NET`, `CI/CD`, `Node.js`, `React.js`, `Next.js`), greedy longest-span overlap suppression, trailing-char/boundary guards (`Java` != `JavaScript`, `C` != `C++`/`C#`, `R` != `R. Patel`/`R&D`, `Go` != verb phrases, `github.com/` URL != `Git`).
  - `backend/app/ai/resume_nlp.py` — extracts contact (`name`, `email`, `phone`, `location`, `linkedin`, `github`, `portfolio`), `technical_skills`, `soft_skills`, `education`, `experience`, `projects`, and `certifications`, each with `evidence` and `confidence`.
  - `backend/app/ai/evaluation.py` — computes exact TP/FP/FN, Precision, Recall, and F1 overall and per category.
- Created 8-sample hand-labelled fictional test set in `backend/tests/eval/labelled_resumes.json` covering all negative/positive traps.
- Added backend extraction & correction endpoints (`POST /api/v1/resumes/{id}/extract`, `PATCH /api/v1/resumes/{id}/extraction` marking edits `source="manual_edit"` / `confidence=1.0` and syncing `skills` + `resume_skills`, and `GET /api/v1/skills`).
- Wrote `backend/tests/test_nlp_extraction.py` and `docs/nlp-extraction-and-confidence.md`.
- Upgraded `frontend/src/pages/ResumeAnalysisPage.jsx` + `frontend/src/utils/sampleData.js` to show technical vs soft skills, evidence quotes, confidence formula explanation, certifications, and interactive **Edit Extracted Data** mode (add/remove skills, edit contact details, add/remove certifications, honest local-preview banner until backend connects, reset sample). Added Vitest test covering the full edit flow.

### Done Previously
- **Phase 0 (Partial):** Audit, docs, folder tree, `.gitignore`, `.env.example` (`00e6e40`).
- **Phase 1 (Complete):** 9 Mermaid diagrams, API spec, error handling, trade-offs, feature matrix (`762a3ce`).
- **Phase 2 (Complete):** Monochrome UI (12 components, 13 pages, 25/25 Vitest, Vite build, browser QA screenshots) (`657a0de`).
- **Phase 4 (Code Complete, runtime pending):** 10 SQLAlchemy models, `0001_initial_schema.py`, Argon2id/JWT/refresh cookies, rate limiting, isolation tests (`fb1ece1`).
- **Phase 5 (Code Complete, runtime pending):** Upload validation, storage interface, PyMuPDF/OCR pipeline, cleaner, section parser, synthetic fixture generator (`9ca0705`).

### Tests & Verification Results
- **Frontend `npm.cmd test` (Vitest `5.1.2`):** **2/2 files, 26/26 tests passed** (includes new `ResumeAnalysisPage` edit/correction test).
- **Frontend `npm.cmd run build` (Vite `8.4.6`):** **Passed** (see end-of-phase report for exact timing/sizes).
- **Backend `pytest` & `python -m app.ai.evaluation`:** **NOT RUN** — blocked because `Python 3.12`, `PostgreSQL`, and `Tesseract OCR` are not installed on this machine.

### Known Issues / Open Items
1. **BLOCKER:** `Python 3.12` + `pip`, `PostgreSQL`, and `Tesseract OCR` are still missing locally; exact precision/recall metrics cannot be measured until executed.
2. **UI correction mode:** Saves to local preview state and clearly tells the user server persistence uses `PATCH /api/v1/resumes/{id}/extraction` once backend runs.

### Remaining Tasks
- [ ] Install Python 3.12, PostgreSQL 16 (or cloud DB), and Tesseract OCR.
- [ ] Run `alembic upgrade head`, download `en_core_web_sm` (optional), run `python -m app.ai.evaluation` to record actual precision/recall, and run full `pytest -v`.

### Next Phase
- Once tools are installed and Phase 4–6 tests + precision/recall metrics are verified, proceed to matching engine (`scikit-learn` TF-IDF + `Sentence Transformers` semantic scoring) & skill gap recommendations upon user approval.
