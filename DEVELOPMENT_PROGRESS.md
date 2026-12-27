# Development Progress

## Current Phase: Phase 8 — Pure Explainable Hybrid Matching Engine (**Code Written — Runtime Verification Blocked on Missing Python 3.12**)

Last updated: `2026-12-27`

> **Honesty notice (Rule 6 & Rule 11):** `Python 3.12` + `pip`, `PostgreSQL`, and `Tesseract OCR` are still not installed locally. Backend `pytest` has **not** executed yet; JSON graph integrity against `skill_taxonomy.json` was verified with PowerShell.

---

### Done (Phase 8 — Pure Module, Zero Web/DB/UI Code)
- Added verified late-2026 pins in `backend/requirements.txt`: `numpy==2.6.0`, `scikit-learn==1.9.1`, `sentence-transformers==6.3.0` (with CPU PyTorch install guidance).
- Created `backend/app/ai/matching_config.py` — configurable `MatchingWeights` (`50%` technical skills, `20%` semantic similarity, `15%` experience, `10%` education, `5%` project relevance) and `MatchingConfig` (`80%/20%` mandatory/preferred, `30%/70%` TF-IDF/embedding, partial credit factor, explicit `allow_tfidf_only_fallback=False` default).
- Created `backend/app/ai/skill_relations.json` — curated related-skill graph (27 weighted edges, all slugs verified against `skill_taxonomy.json`).
- Created `backend/app/ai/embeddings.py` — thread-safe singleton `EmbeddingModelRegistry` proving each model loads **once**, injectable `EmbedderProtocol`, pure cosine helper, explicit `EmbeddingModelUnavailableError`.
- Created `backend/app/ai/matcher.py` — pure `score_resume_job_match(...)`:
  - `technical_skills` keeps `exact_matches`, `related_matches` (partial credit), and `missing_skills` strictly separate.
  - `semantic_similarity` blends TF-IDF (30%) + embeddings (70%) and **never counts as proof of any skill**.
  - `experience` merges overlapping year intervals to avoid double-counting parallel roles.
  - `education` compares degree rank + field overlap + `"or equivalent experience"` clause.
  - `project_relevance` scores best matching project via exact token/keyword overlap (`Java != JavaScript`, `C`/`R` symbol guards).
  - Excludes missing-data components, rescales remaining weights to `1.0`, reports exact `data_coverage.percent` + full reasons & evidence per component.
- Wrote `backend/tests/test_matching_engine.py` (includes AST zero-web/DB-import check, singleton `load_count == 1` test, strong-match range `85–100`, related-skill separation test, **100% fake semantic similarity still yields `0.0` tech score** test, and custom-weight/rescaling test).
- Added `docs/matching-engine.md` and updated `README.md`.

### Done Previously
- **Phase 0–1:** Audit/scaffold (`00e6e40`), diagrams/spec/matrix (`762a3ce`).
- **Phase 2:** Monochrome frontend verified at 360px/768px/1440px in light & dark (`657a0de`).
- **Phase 4–7:** Models + Alembic `0001`/`0002`, Argon2id/JWT/cookies, PDF/OCR pipeline, spaCy PhraseMatcher NLP + 60-skill taxonomy + eval set + UI editors, JD parser + review/edit/save API/UI + `Modal.jsx` focus fix (`fb1ece1`, `9ca0705`, `40a64da`, `136e945`; frontend `30/30` Vitest passing).

### Tests & Verification Results
- **PowerShell JSON cross-check:** All `skill_relations.json` slugs verified to exist in `skill_taxonomy.json` (see end-of-phase output).
- **Backend `pytest tests/test_matching_engine.py`:** **NOT RUN** — blocked on missing Python 3.12.

### Known Issues / Open Items
1. **BLOCKER:** `Python 3.12` + `pip`, `PostgreSQL`, and `Tesseract OCR` remain uninstalled locally.
2. **NumPy / spaCy wheel check:** Verify `numpy==2.6.0` compatibility with `spacy==3.8.0` when installing Python packages (pin `numpy<2.3` if spaCy wheel bounds require it).

### Next Phase
- Wire the pure matching engine into FastAPI (`POST /api/v1/analysis-results`, history/export) and connect frontend screens once approved — or install local tools to execute all backend migrations & Pytest suites.
