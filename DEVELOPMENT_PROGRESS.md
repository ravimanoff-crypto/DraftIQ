# Development Progress

## Current Phase: Phase 9 — Skill-Gap Ranking, Curated Learning Roadmap & Optional LLM Layer (**Links Verified HTTP 200 & Committed — Backend `pytest` Blocked on Missing Python 3.12**)

Last updated: `2026-12-27`

> **Honesty notice (Rule 6 & Rule 11):** All `46` curated official documentation entries were live-verified HTTP `200` on `2026-12-27`. `Python 3.12` + `pip`, `PostgreSQL`, and `Tesseract OCR` are still not installed locally, so backend `pytest` has **not** run yet.

---

### Done (Phase 9)
- Verified official documentation URLs live via PowerShell `Invoke-WebRequest`:
  - Replaced `aws` `404` and `spring-boot` `308` with `200` official URLs.
  - Intentionally omitted `mysql` (`403` on automated check) rather than leaving an unverified URL.
- Created `backend/app/ai/curated_resources.json` (`46` skills, all URLs HTTP `200` verified, `verified_at: "2026-12-27"`, topics, prerequisites, estimated hours, practice projects — zero invented courses/URLs).
- Created `backend/app/ai/learning_roadmap.py` — ranks `mandatory` strictly before `preferred`, topological prerequisite ordering (`docker -> kubernetes`, `python -> fastapi`, `sql -> postgresql`), category grouping, total hours & weeks estimate, related-skill ramp-up adjustment note, capstone project brief, and honest `resources: []` for uncatalogued skills.
- Created `backend/app/ai/llm_explainer.py` — optional explanation layer **strictly OFF by default** (`LLM_EXPLANATION_ENABLED=false`, `LLM_PROVIDER=disabled`), deterministic summary works identically with zero API keys or network calls.
- Updated `backend/app/core/config.py` and `.env.example` with optional LLM flags (default disabled, empty placeholder credentials).
- Wrote `backend/tests/test_roadmap_and_resources.py` and `docs/learning-roadmap.md`.

### Done Previously
- **Phase 0–1:** Audit/scaffold (`00e6e40`), diagrams/spec/matrix (`762a3ce`).
- **Phase 2:** Monochrome frontend verified at 360px/768px/1440px in light & dark (`657a0de`).
- **Phase 4–8:** Models + Alembic `0001`/`0002`, Argon2id/JWT/cookies, PDF/OCR pipeline, spaCy NLP + 60-skill taxonomy + eval set + UI editors, JD parser + review/edit/save API/UI + `Modal.jsx` focus fix (`30/30` Vitest passing), pure hybrid matching engine (`a2b886c`).

### Tests & Verification Results
- **Live URL check (PowerShell):** All **46** skill URLs in `curated_resources.json` verified HTTP `200` on `2026-12-27` (plus JSON cross-check against `skill_taxonomy.json` — see end-of-phase report).
- **Backend `pytest tests/test_roadmap_and_resources.py`:** **NOT RUN** — blocked because `Python 3.12` is not installed locally.

### Known Issues / Open Items
1. **BLOCKER:** `Python 3.12` + `pip`, `PostgreSQL`, and `Tesseract OCR` remain uninstalled locally.
2. **MySQL docs omitted:** Oracle returned `403` to automated checks; users can add/verify a preferred MySQL link manually later if needed.

### Remaining Tasks
- [ ] Install Python 3.12, PostgreSQL 16 (or cloud DB), and Tesseract OCR to execute all migrations, precision/recall eval, and full Pytest suites (`Phases 4–9`).

### Next Phase
- Wire Phases 8–9 into FastAPI endpoints and connect the React frontend end-to-end (replacing Phase 2 sample data) upon approval.
