# NLP Extraction & Confidence Scoring (Phase 6)

Standalone document-intelligence modules live under `backend/app/ai/` with zero HTTP or database dependencies so they can run inside FastAPI, CLI evaluations, or Pytest independently.

---

## 1. Architecture & Files

| File | Responsibility |
| --- | --- |
| `backend/app/ai/skill_taxonomy.json` | Curated technical & soft skills with categories, slugs, synonyms (`JS` → `JavaScript`, `k8s` → `Kubernetes`, `pg` → `PostgreSQL`), and disambiguation flags. |
| `backend/app/ai/skill_extractor.py` | spaCy `PhraseMatcher` (`attr="LOWER"`) with tokenizer special cases (`C++`, `C#`, `.NET`, `CI/CD`, `Node.js`, `React.js`), longest-span overlap suppression, character/trailing-symbol guards, and strict context checks for `C`, `R`, and `Go`. |
| `backend/app/ai/confidence.py` | Transparent additive confidence rubrics returning both the score (`0.00`–`0.99` auto, `1.00` manual edit) and the per-signal breakdown. |
| `backend/app/ai/resume_nlp.py` | Orchestrates cleaning, section parsing, spaCy/rule contact extraction, technical/soft skills, education, experience, projects, and certifications — every item includes `evidence` text and `confidence`. |
| `backend/app/ai/evaluation.py` | Evaluates predictions against `backend/tests/eval/labelled_resumes.json` and outputs TP/FP/FN, Precision, Recall, and F1 overall and per category. |

---

## 2. Why Naive Substring Matching Fails (and How We Prevent It)

- **`"Java" in "JavaScript"`:** Blocked by spaCy token-level matching (`["javascript"]` != `["java"]`) AND explicit word-boundary/lookahead regex guards.
- **`C` vs `C++` vs `C#`:** Tokenizer special cases keep `C++` and `C#` intact as single tokens; greedy longest-span overlap suppression picks `C++`/`C#` over `C`; trailing-character checks reject `+`, `#`, `-`, `.`, `/` immediately after `C`.
- **`R` vs initials/prose (`R. Patel`, `R&D`):** Case-sensitive uppercase `R` only, blocks trailing `.`, `&`, `-`, and requires `skills` section OR adjacent data/language context (`Python`, `SQL`, `RStudio`, `statistics`, delimited skill list).
- **`Go` vs English verb (`"go to"`, `"ready to go"`):** Case-sensitive `"Go"` (or lowercase `"golang"`) with before/after verb phrase rejection and technical context check.
- **`github.com/<user>` header URLs:** Excluded from creating a false-positive `Git` skill.

---

## 3. How Confidence Scores Are Calculated

All automated scores are **clamped to `[0.00, 0.99]`**. **`1.00` is reserved strictly for user manual edits (`source: "manual_edit"`).**

### Skills (`technical_skills` / `soft_skills`)
```text
confidence = clamp_0_99(
    base            # 0.55 canonical | 0.50 synonym | 0.40 ambiguous short (C, R, Go)
  + section_bonus   # 0.25 skills | 0.18 experience/projects | 0.12 summary/education/certs | 0.08 other
  + repeat_bonus    # 0.12 found in >=2 distinct sections | 0.06 repeated in same section | 0.00 once
  + context_bonus   # 0.08 strong tech/action clue nearby | 0.00 none
  + penalty         # -0.15 ambiguous short token outside core sections without context clue
)
```
Matches below `0.45` are discarded.

### Entities
- **Contact:** Email `0.95`, LinkedIn `0.96`, GitHub `0.95`, Phone `0.92` (with label) / `0.84` (pattern only), Name `0.88` (spaCy `PERSON`) / `0.72` (header line heuristic), Location `0.80` (`City, ST`) / `0.74` (spaCy `GPE`).
- **Education:** Degree keyword `0.45` + institution `0.25` + year/period `0.15` + section `0.15`.
- **Experience:** Role keyword `0.35` + organization `0.20` + date range `0.25` + section `0.15` + bullet highlights `0.04`.
- **Projects:** Section `0.40` + `name: description` separator `0.25` + recognized tech skill `0.25` + action verb `0.08`.
- **Certifications:** Section `0.45` + issuer/cert keyword `0.35` + year `0.15`.

---

## 4. Running the Precision / Recall Evaluation

Once Python 3.12 and `backend/requirements.txt` are installed:

```powershell
Set-Location "p:\DraftIQ\backend"
.\.venv\Scripts\python.exe -m spacy download en_core_web_sm   # optional for NER; PhraseMatcher works with blank('en') too
.\.venv\Scripts\python.exe -m app.ai.evaluation
```

*(Until Python 3.12 is installed on this machine, exact measured precision/recall values are intentionally not reported here.)*

---

## 5. User Correction API & UI

- `POST /api/v1/resumes/{id}/extract` — runs standalone NLP pipeline and persists results to `resumes.sections_json`, `skills`, and `resume_skills`.
- `PATCH /api/v1/resumes/{id}/extraction` — owner-scoped endpoint allowing users to correct `contact`, `technical_skills`, `soft_skills`, `education`, `experience`, `projects`, and `certifications` (marked `source: "manual_edit"`, `confidence: 1.0`).
- `GET /api/v1/skills?q=` — browses/searches the skill taxonomy with synonyms.
- **Frontend UI (`ResumeAnalysisPage.jsx`):** Includes an `Edit Extracted Data` mode for correcting contact details, adding/removing technical & soft skills, editing education/experience/projects/certifications, viewing evidence + confidence formulas, and honest local-preview state until the backend is running.
