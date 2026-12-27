# Hybrid Explainable Matching Engine (Phase 8)

Pure Python scoring engine under `backend/app/ai/` with **zero web, database, or UI imports**.

---

## 1. Files

- [matching_config.py](../backend/app/ai/matching_config.py) — configurable weights & sub-weights (`MatchingWeights`, `MatchingConfig`).
- [skill_relations.json](../backend/app/ai/skill_relations.json) — curated related-skill partial-credit graph (e.g., `FastAPI ↔ Flask`, `PostgreSQL ↔ MySQL`, `Docker ↔ Kubernetes`).
- [embeddings.py](../backend/app/ai/embeddings.py) — thread-safe singleton loader (`get_embedding_model`) guaranteeing `SentenceTransformer` loads **once** per model name, plus `EmbedderProtocol` for deterministic tests and pure-Python cosine helper.
- [matcher.py](../backend/app/ai/matcher.py) — pure `score_resume_job_match(resume_data, job_data, config=..., embedder=...)` returning `overall_score`, `data_coverage`, configured vs effective weights, and full per-component evidence and reasons.

---

## 2. Default Component Weights

| Component | Default Weight | Sub-Weights & Policy |
| --- | --- | --- |
| `technical_skills` | **50%** | Mandatory **80%**, Preferred **20%**. Exact taxonomy match = `1.0`. Related skill = partial credit (listed separately in `related_matches`, **never** in `exact_matches`). Missing = `0.0`. |
| `semantic_similarity` | **20%** | `scikit-learn` TF-IDF cosine **30%** + `SentenceTransformer` embedding cosine **70%**. **Never counts as proof that a candidate has a skill.** |
| `experience` | **15%** | Explicit `experience_years` or merged non-overlapping date ranges vs JD `min_years`. |
| `education` | **10%** | Degree rank + field-of-study overlap (honors `"or equivalent experience"` when candidate has `>= 2` yrs). |
| `project_relevance` | **5%** | Best project's exact target-skill + keyword overlap. |

---

## 3. Missing-Data Exclusion & Rescaling

If any component lacks data (e.g., JD specifies no degree, or resume lists no projects):
1. It is marked `available: false`, `score: null`, `effective_weight: 0.0`.
2. Remaining available components' weights are rescaled to sum to `1.0`.
3. `data_coverage.percent` reports the exact percentage of configured signal weight backing the final score (e.g., `85.0%` when `education` + `project_relevance` are excluded).

---

## 4. Installing & Testing

```powershell
Set-Location "p:\DraftIQ\backend"
# CPU-only PyTorch avoids large CUDA downloads on dev/starter servers:
.\.venv\Scripts\python.exe -m pip install torch --index-url https://download.pytorch.org/whl/cpu
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\pytest.exe tests/test_matching_engine.py -v
```
