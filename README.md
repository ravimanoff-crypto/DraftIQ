# DraftIQ — AI-Powered Resume Analyzer & Job Matching Platform

> A full-stack, explainable resume-to-job matching platform with a monochrome, macOS-inspired React interface, a modular FastAPI + PostgreSQL backend, OCR/PDF extraction, spaCy skill parsing, hybrid semantic scoring, prioritized learning roadmaps, and privacy-first security controls.

**Live URL:** *Not deployed yet — Path 1 (Google Cloud Run) configs are ready in Git; awaiting your GCP, Neon, Cloudflare R2, and Vercel setup (see [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)).*  
**Status:** Phases 0–13 and 15 complete in Git (`main`). Frontend test suite (`30/30` Vitest), production build (`367ms`), `npm.cmd audit` (`0` vulnerabilities), and responsive browser QA passed. Backend `pytest` (`73` collected cases), `pip-audit`, Alembic migrations, and the live backend-connected E2E journey await local installation of Python 3.12, PostgreSQL, and Tesseract OCR.

---

## Table of Contents

1. [Overview](#overview)
2. [Problem Statement](#problem-statement)
3. [Objectives](#objectives)
4. [Key Features](#key-features)
5. [Tech Stack & Pinned Versions](#tech-stack--pinned-versions)
6. [Architecture & Database ER Diagrams](#architecture--database-er-diagrams)
7. [API Reference (`/api/v1`)](#api-reference-apiv1)
8. [NLP Extraction Method](#nlp-extraction-method)
9. [Hybrid Matching Formula](#hybrid-matching-formula)
10. [Local Setup](#local-setup)
11. [Environment Variables](#environment-variables)
12. [Screenshots](#screenshots)
13. [Test Results](#test-results)
14. [Live URL & Deployment Status](#live-url--deployment-status)
15. [Limitations & Future Work](#limitations--future-work)
16. [Documentation Index](#documentation-index)

---

## Overview

DraftIQ helps candidates and mentors inspect how closely a PDF resume aligns with a target job description — **without black-box scores**. Every match breaks down exact skill matches, related partial-credit skills, semantic alignment, experience fit, education, and project relevance, then converts missing skills into a prerequisite-ordered study roadmap backed by live-verified official documentation links.

The interface follows a strict monochrome, macOS-inspired design system (black, white, and neutral grays only — zero accent colors) with light and dark themes, pill buttons, accessible `role="switch"` toggles, icon + label + fill-pattern status encoding, WCAG AA contrast, reduced-motion support, and `360px`–desktop responsiveness.

---

## Problem Statement

Most automated resume screeners and "AI matchers" suffer from three flaws:
1. **Opaque scores:** A single percentage tells candidates *nothing* about which skills were found, missed, or inferred.
2. **Naive keyword matching:** Substring searches confuse `Java` with `JavaScript`, collapse `C`/`C++`/`C#`, treat the English verb `"go"` as the `Go` language, or count semantic similarity as proof of a skill the candidate never claimed.
3. **Weak privacy & dead-end outputs:** Users often upload sensitive PDFs without clear deletion/retention controls, and rarely receive concrete, verified next steps to close their gaps.

---

## Objectives

- Build an end-to-end, modular web product separating **routes**, **services**, **models**, **schemas**, and **pure AI/NLP logic**.
- Parse native and scanned PDF resumes safely (real `%PDF-` signature validation, size/page/geometry caps, OCR fallback, random storage keys).
- Provide **transparent, auditable NLP confidence scores** with user-editable corrections (`manual_edit` = `1.00`).
- Ensure **semantic similarity never substitutes for skill evidence** and **exclude/rescale missing scoring components honestly** with explicit `data_coverage`.
- Guarantee strict per-user data isolation, password-confirmed account/file deletion, retention cleanup, and zero secrets in Git or logs.
- Deliver an accessible, zero-color UI that stays clear in both light and dark modes from `360px` phones to `1440px` desktops.

---

## Key Features

- **Authentication & Security:** Argon2id password hashing, 15-min HS256 in-memory access JWTs, 7-day rotating SHA-256-hashed opaque refresh tokens in `HttpOnly` cookies with `family_id` reuse detection, `Origin` + `X-Requested-With: DraftIQ` CSRF guard, single-flight Axios refresh interceptor, role checks (`user`/`admin`), and sliding-window rate limits with stale-key pruning.
- **PDF Upload & OCR Pipeline:** `%PDF-` magic-byte verification, MIME check, `5 MB` / `15`-page / `10,000 pt` limits, `16 MP` OCR decompression-bomb cap, pluggable private storage (`LocalStorageBackend` / `S3StorageBackend`), PyMuPDF two-column reading-order extraction, Tesseract OCR fallback for scanned PDFs, text cleaning, and section detection.
- **Explainable Resume & JD NLP:** Curated 60-skill taxonomy (`50` technical, `10` soft) with synonyms, tokenizer special cases, collision-safe slug normalization (`cpp`, `csharp`, `dotnet`, `cicd`), evidence snippets, confidence breakdowns, and full user review/edit workflows before saving.
- **Hybrid Explainable Matching:** Pure Python engine (zero web/DB imports) combining exact/related technical skills, TF-IDF + MiniLM embeddings, experience, education, and project relevance — with dynamic weight rescaling and `data_coverage` transparency.
- **Prioritized Learning Roadmaps:** Ranks missing skills (mandatory before preferred) in prerequisite order, groups by category, estimates study effort, suggests a practice project + capstone, and links only to **48 live-verified HTTPS official docs URLs** (checked HTTP `200` on `2026-12-27`). Optional LLM explainer is **strictly OFF by default**.
- **Privacy, Exports & Retention:** Markdown/JSON report exports (`nosniff` + `attachment`), password-confirmed `DELETE /api/v1/auth/me` deleting DB rows and private PDFs, retention cleanup CLI/admin endpoint (`7d` sessions, `90d` activity, `7d` failed uploads), and secret/JWT/resume-text log redaction.
- **Accessible Monochrome UI:** 13 lazy-loaded routes (`React.lazy` + `Suspense`), 12 reusable UI primitives, monochrome patterned Recharts (`solid`, `diagonal hatch`, `dot grid`, `vertical stripes`, `outline`), and explicit `Skeleton` / `EmptyState` / `ErrorState` views everywhere.

---

## Tech Stack & Pinned Versions

| Layer | Technologies (Exact Pinned Versions) |
| --- | --- |
| **Frontend** | `react@19.3.1`, `react-dom@19.3.1`, `react-router-dom@7.18.8`, `axios@1.23.0`, `recharts@3.11.3`, `lucide-react@1.96.0`, `tailwindcss@4.3.5`, `vite@8.4.6` |
| **Backend** | Python `3.12` target, `fastapi==0.168.5`, `uvicorn[standard]==0.58.0`, `pydantic==2.14.4`, `pydantic-settings==2.16.4`, `sqlalchemy==2.0.59`, `alembic==1.20.1`, `psycopg[binary]==3.3.11` |
| **Auth & Security** | `PyJWT==2.15.1`, `pwdlib[argon2]==0.4.2`, `argon2-cffi==25.1.0`, `email-validator==2.4.0` |
| **NLP / ML / OCR** | `PyMuPDF==2.3`, `pytesseract==0.3.13`, `Pillow==13.0.0`, `spacy==3.8.0` (`en_core_web_sm`), `numpy==2.6.0`, `scikit-learn==1.9.1`, `sentence-transformers==6.3.0` (`all-MiniLM-L6-v2`) |
| **Database** | PostgreSQL (managed Neon Free recommended for prod — no expiry) |
| **Testing** | Backend: `pytest==9.2.0`, `httpx==0.29.0`; Frontend: `vitest@5.1.2`, `@testing-library/react@16.3.3`, `@testing-library/jest-dom@8.0.0`, `@testing-library/user-event@14.6.15`, `jsdom@31.3.0` |
| **Target Deploy** | Frontend: Vercel Hobby; Backend: Google Cloud Run (Docker, `2 GiB` RAM, port `8080`); DB: Neon PostgreSQL; PDFs: Cloudflare R2 (`S3StorageBackend`) |

---

## Architecture & Database ER Diagrams

### System Architecture

```mermaid
flowchart LR
    User["Browser (360px - Desktop, Light/Dark)"]
    FE["React + Vite + Tailwind + Recharts (SPA)"]
    API["FastAPI REST API (/api/v1, Middleware, Rate Limits)"]
    SVC["Services Layer (auth, resume, job, analysis, retention, storage)"]
    AI["Pure AI/NLP Engine (PyMuPDF, Tesseract, spaCy, TF-IDF, MiniLM)"]
    DB[("PostgreSQL (SQLAlchemy 2 + Alembic)")]
    Store["Private Storage (Local Disk / S3-Compatible R2)"]

    User -->|"HTTPS UI"| FE
    FE -->|"Axios (Bearer in-memory + HttpOnly refresh cookie)"| API
    API --> SVC
    SVC -->|"run_in_threadpool (PDF/OCR)"| AI
    SVC -->|"ORM + Deferred/Paginated Queries"| DB
    SVC -->|"UUID keys, never raw filename"| Store
```

### Implemented PostgreSQL ER Diagram (10 Tables)

Matches `backend/app/models/*.py` and Alembic migrations `0001_initial_schema.py` + `0002_job_parsed_json.py`.

```mermaid
erDiagram
    users ||--o{ refresh_sessions : has
    users ||--o{ resumes : owns
    users ||--o{ job_descriptions : creates
    users ||--o{ analysis_results : runs
    users ||--o{ recommendations : receives
    users ||--o{ user_activity : triggers

    resumes ||--o{ resume_skills : contains
    skills ||--o{ resume_skills : classifies

    job_descriptions ||--o{ job_skills : requires
    skills ||--o{ job_skills : classifies

    resumes ||--o{ analysis_results : evaluated_in
    job_descriptions ||--o{ analysis_results : target_of
    analysis_results ||--o{ recommendations : generates
    skills ||--o{ recommendations : targets

    users {
        uuid id PK
        varchar email UK "unique lower(email)"
        varchar full_name
        varchar password_hash "Argon2id"
        varchar role "user | admin"
        boolean is_active
        varchar preferred_theme "light | dark"
        timestamptz created_at
        timestamptz updated_at
    }

    refresh_sessions {
        uuid id PK
        uuid user_id FK "CASCADE"
        uuid family_id "reuse revocation group"
        varchar token_hash UK "SHA-256"
        timestamptz expires_at
        timestamptz revoked_at
        uuid replaced_by_id FK "SET NULL"
        varchar user_agent
        timestamptz created_at
    }

    skills {
        uuid id PK
        varchar slug UK "collision-safe"
        varchar name
        varchar category
        jsonb aliases_json
        boolean is_sample_seed
        timestamptz created_at
    }

    resumes {
        uuid id PK
        uuid user_id FK "CASCADE"
        varchar original_filename
        varchar storage_key UK "UUID.pdf"
        integer file_size_bytes ">= 0"
        varchar sha256_hash
        varchar mime_type
        varchar status "uploaded|processing|completed|needs_ocr|failed"
        varchar extraction_method "pymupdf|tesseract_ocr|hybrid"
        integer page_count
        text extracted_text "deferred in list queries"
        jsonb sections_json "includes nlp_extraction"
        numeric experience_years
        varchar error_code
        text error_message
        timestamptz created_at
        timestamptz updated_at
    }

    resume_skills {
        uuid id PK
        uuid resume_id FK "CASCADE"
        uuid skill_id FK "RESTRICT"
        varchar source "taxonomy_match|spacy_ner|manual_edit"
        numeric confidence "0..1"
        varchar evidence_snippet
    }

    job_descriptions {
        uuid id PK
        uuid owner_user_id FK "CASCADE (null only if is_sample)"
        varchar title
        varchar company
        varchar location
        text raw_description
        varchar experience_level "entry|mid|senior|lead"
        jsonb parsed_json "migration 0002"
        boolean is_sample
        timestamptz created_at
        timestamptz updated_at
    }

    job_skills {
        uuid id PK
        uuid job_description_id FK "CASCADE"
        uuid skill_id FK "RESTRICT"
        varchar requirement_type "required|preferred"
        numeric weight "> 0"
    }

    analysis_results {
        uuid id PK
        uuid user_id FK "CASCADE"
        uuid resume_id FK "CASCADE"
        uuid job_description_id FK "CASCADE"
        numeric overall_score "0..100"
        numeric skill_coverage_score "0..100"
        numeric tfidf_score "0..100"
        numeric semantic_score "0..100"
        numeric experience_fit_score "0..100 nullable"
        jsonb weights_json
        jsonb explanation_json "match + roadmap + explanation"
        varchar model_name
        timestamptz created_at
    }

    recommendations {
        uuid id PK
        uuid user_id FK "CASCADE (null only if catalog)"
        uuid analysis_result_id FK "CASCADE"
        uuid skill_id FK "CASCADE"
        varchar gap_status "missing_required|missing_preferred|catalog"
        numeric priority_score "0..100"
        varchar title
        varchar provider
        varchar url
        varchar resource_type "docs|course|project|book|tutorial"
        varchar difficulty "beginner|intermediate|advanced"
        integer estimated_hours
        text rationale
        boolean is_sample_catalog
        timestamptz created_at
    }

    user_activity {
        uuid id PK
        uuid user_id FK "SET NULL"
        varchar action "metadata only"
        varchar resource_type
        uuid resource_id
        integer status_code
        varchar request_id
        timestamptz created_at
    }
```

---

## API Reference (`/api/v1`)

Total implemented routes: **`38`** (`health.py`: 2, `auth.py`: 9, `resources.py`: 27). Full request/response schemas and error codes are in [docs/api-specification.md](docs/api-specification.md).

| Group | Method & Path | Purpose | Auth |
| --- | --- | --- | --- |
| **Health** | `GET /health`, `GET /health/ready` | Liveness + DB/OCR readiness probes | Public |
| **Auth** | `POST /auth/register`, `POST /auth/login` | Create account / sign in (issues JWT + HttpOnly cookie) | Public (rate-limited) |
| **Auth** | `POST /auth/refresh`, `POST /auth/logout` | Rotate refresh cookie / revoke session | Cookie + CSRF header |
| **Profile** | `GET /auth/me`, `PATCH /auth/me`, `DELETE /auth/me` | Read profile / update name & theme / password-confirmed delete | Bearer JWT |
| **Admin** | `GET /auth/admin/ping`, `POST /auth/admin/retention/cleanup` | RBAC check / run retention cleanup | Bearer JWT (`admin`) |
| **Resumes** | `POST /resumes/upload`, `POST /resumes` | Upload validated PDF (threadpool) / metadata create | Bearer JWT |
| **Resumes** | `GET /resumes`, `GET /resumes/{id}`, `PATCH /resumes/{id}`, `DELETE /resumes/{id}` | Paginated list (`defer` blobs), detail, rename, delete row+file | Bearer JWT (owner) |
| **Resumes** | `GET /resumes/{id}/preview`, `GET /resumes/{id}/file` | Sections/text preview / `attachment` PDF download (`nosniff`) | Bearer JWT (owner) |
| **Resumes** | `POST /resumes/{id}/reprocess`, `POST /resumes/{id}/extract`, `PATCH /resumes/{id}/extraction` | Re-run PDF/OCR, run NLP, save user edits (`manual_edit=1.0`) | Bearer JWT (owner) |
| **Skills** | `GET /skills?q=&category=` | Search curated skill taxonomy & synonyms | Bearer JWT |
| **Jobs** | `POST /job-descriptions/parse` | Preview extracted mandatory/preferred JD fields (no save) | Bearer JWT (rate-limited) |
| **Jobs** | `POST /job-descriptions`, `GET /job-descriptions`, `GET /job-descriptions/{id}`, `PATCH /job-descriptions/{id}`, `DELETE /job-descriptions/{id}` | Reviewed JD CRUD (sample templates are read-only) | Bearer JWT (owner) |
| **Analysis** | `POST /analysis-results`, `GET /analysis-results`, `GET /analysis-results/{id}`, `DELETE /analysis-results/{id}` | Run hybrid match + persist roadmap / paginated history / delete | Bearer JWT (owner) |
| **Reports** | `GET /analysis-results/{id}/roadmap`, `GET /analysis-results/{id}/export?format=md\|json` | Fetch roadmap JSON / download report (`nosniff`) | Bearer JWT (owner) |
| **Recs** | `GET /recommendations?analysis_result_id=`, `GET /recommendations/{id}`, `DELETE /recommendations/{id}` | Paginated ranked recommendations (catalog read-only) | Bearer JWT (owner) |

Standard error envelope across all routes:
```json
{
  "error": {
    "code": "RESOURCE_NOT_FOUND",
    "message": "The requested resume could not be found.",
    "details": [],
    "request_id": "req_a1b2c3d4e5f67890",
    "timestamp": "2026-12-27T05:50:00Z"
  }
}
```
Validation errors (`422`) strip raw input values so passwords never echo back; non-owned private IDs return `404` (not `403`) to prevent enumeration.

---

## NLP Extraction Method

Implemented as standalone modules under `backend/app/ai/` with zero HTTP or DB coupling (details in [docs/nlp-extraction-and-confidence.md](docs/nlp-extraction-and-confidence.md)):

1. **PDF Extraction & Cleaning:** PyMuPDF block reading-order sort handles single- and two-column layouts; pages below `OCR_MIN_CHARS_THRESHOLD` (`100`) with a large image or sparse text trigger grayscale Tesseract OCR (capped at `16 MP`).
2. **Skill Matching (No Naive Substrings):** Uses spaCy `PhraseMatcher` (`attr="LOWER"`) with tokenizer special cases (`C++`, `C#`, `.NET`, `CI/CD`, `Node.js`, `React.js`), longest-span overlap suppression, trailing-character guards, and strict disambiguation rules:
   - `"Java"` never matches `"JavaScript"` (token-level + boundary checks).
   - `C` forbids trailing `+`, `#`, `-`, `.`, `/`.
   - `R` requires uppercase + core skills section or nearby data-science context (`Python`, `SQL`, `RStudio`, `statistics`).
   - `Go` requires uppercase `"Go"` (or `"golang"`) and rejects English verb phrases (`"go to"`, `"ready to go"`).
   - `github.com/<user>` URLs never trigger false-positive `Git`.
3. **Collision-Safe Slugs:** Shared `slugify_skill` / `slugifySkill` helpers map `C++` → `cpp`, `C#` → `csharp`, `F#` → `fsharp`, `.NET` → `dotnet`, `CI/CD` → `cicd`, `Node.js` → `nodejs`, and `Next.js` → `nextjs`.
4. **Transparent Confidence Rubric (Clamped `0.00–0.99`, `1.00` reserved for manual edits):**

```text
confidence = clamp(0.00, 0.99,
    base            # 0.55 canonical | 0.50 synonym | 0.40 ambiguous short (C, R, Go)
  + section_bonus   # 0.25 skills | 0.18 experience/projects | 0.12 summary/edu/certs | 0.08 other
  + repeat_bonus    # 0.12 >=2 distinct sections | 0.06 same section repeat | 0.00 single
  + context_bonus   # 0.08 nearby tech/action clue
  - penalty         # 0.15 ambiguous short token outside core sections without clue
)
```
Automated matches below `0.45` are discarded; user edits via `PATCH /resumes/{id}/extraction` set `source="manual_edit"` and `confidence=1.0`.

---

## Hybrid Matching Formula

Pure Python module (`backend/app/ai/matcher.py`, zero web/DB imports — see [docs/matching-engine.md](docs/matching-engine.md)).

$$\text{Overall Score} = 100 \times \frac{\sum_{c \in A} w_c \cdot s_c}{\sum_{c \in A} w_c}, \qquad \text{Data Coverage (\%)} = 100 \times \frac{\sum_{c \in A} w_c}{\sum_{c \in C} w_c}$$

where $C$ is all 5 configured components, $A \subseteq C$ is the subset with available data, $w_c$ is the configured weight, and $s_c \in [0, 1]$ is the normalized component score.

| Component | Default Weight | Sub-Formula & Fairness Policy |
| --- | --- | --- |
| **Technical Skills** | **50%** | $0.80 \cdot \text{Mandatory} + 0.20 \cdot \text{Preferred}$. Exact taxonomy match = `1.0`; curated related skill (`skill_relations.json`) earns partial credit and is reported **separately** from exact matches; missing = `0.0`. |
| **Semantic Similarity** | **20%** | $0.30 \cdot \cos_{\text{TF-IDF}} + 0.70 \cdot \cos_{\text{MiniLM}}$ (singleton `all-MiniLM-L6-v2`). **Never counts as proof that a candidate has a skill.** |
| **Experience Fit** | **15%** | Explicit `experience_years` or merged non-overlapping date ranges vs JD `min_years`. |
| **Education** | **10%** | Degree rank + field overlap; honors `"or equivalent experience"` when candidate has ≥ 2 yrs. |
| **Project Relevance** | **5%** | Best project's exact target-skill + keyword overlap. |

Missing components are excluded (`available: false`, `effective_weight: 0.0`), remaining weights rescale to sum to `1.0`, and `data_coverage.percent` tells the user exactly how much signal backs the final score.

---

## Local Setup

### Prerequisites
- **Python `3.12`** (avoid `3.14` — spaCy wheel compatibility risk; see [docs/compatibility-and-setup.md](docs/compatibility-and-setup.md))
- **Node.js LTS + `npm`** (on Windows with restricted PowerShell policy, use `npm.cmd`)
- **PostgreSQL `16+`** (local or cloud Neon URL)
- **Tesseract OCR** (optional for native PDFs; required for scanned PDFs)

### Backend Setup (Windows PowerShell)

```powershell
Set-Location p:\DraftIQ\backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install --upgrade pip
# Install CPU-only PyTorch first to avoid large CUDA downloads:
.\.venv\Scripts\python.exe -m pip install torch --index-url https://download.pytorch.org/whl/cpu
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m spacy download en_core_web_sm

# Configure environment (from repo root):
Copy-Item p:\DraftIQ\.env.example p:\DraftIQ\.env
# Edit .env with your DATABASE_URL and a strong random JWT_SECRET_KEY

# Run migrations and start FastAPI:
.\.venv\Scripts\alembic.exe upgrade head
.\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
```

Interactive OpenAPI docs: `http://localhost:8000/docs`

### Frontend Setup (Windows PowerShell)

```powershell
Set-Location p:\DraftIQ\frontend
npm.cmd install
npm.cmd run dev   # http://localhost:5173
```

---

## Environment Variables

Template: [.env.example](.env.example). **Never commit `.env` or real secrets.**

| Variable | Default (`.env.example`) | Purpose |
| --- | --- | --- |
| `APP_ENV` | `development` | `development` \| `test` \| `production` (enables HSTS & strict prod checks) |
| `LOG_LEVEL` | `INFO` | Python logging level (with secret/JWT/resume redaction filter) |
| `DATABASE_URL` | `postgresql+psycopg://...` | PostgreSQL DSN (prod rejects `CHANGE_ME`) |
| `TEST_DATABASE_URL` | `postgresql+psycopg://.../draftiq_test` | Dedicated PostgreSQL DB for Pytest |
| `JWT_SECRET_KEY` | placeholder | Min 32-char random secret in prod (`secrets.token_urlsafe(48)`) |
| `JWT_ALGORITHM` | `HS256` | Locked strictly to `HS256` |
| `JWT_ACCESS_TOKEN_EXPIRE_MINUTES` | `15` | Access JWT lifetime (`1–60`) |
| `REFRESH_TOKEN_EXPIRE_DAYS` | `7` | Rotating refresh cookie lifetime (`1–30`) |
| `COOKIE_SECURE`, `COOKIE_SAMESITE`, `COOKIE_PARTITIONED`, `COOKIE_DOMAIN` | `false`, `lax`, `false`, empty | Prod requires `COOKIE_SECURE=true` |
| `REQUIRE_CSRF_HEADER_FOR_COOKIE_AUTH` | `true` | Requires `X-Requested-With: DraftIQ` on refresh/logout |
| `CORS_ORIGINS` | `http://localhost:5173` | Explicit comma-separated origins (never `*`) |
| `STORAGE_BACKEND`, `UPLOAD_STORAGE_DIR` | `local`, `storage` | `local` dev disk or `s3` (Cloudflare R2 / S3) |
| `S3_BUCKET`, `S3_ENDPOINT_URL`, `S3_REGION`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | empty | Required when `STORAGE_BACKEND=s3` |
| `MAX_UPLOAD_SIZE_MB`, `MAX_PDF_PAGES` | `5`, `15` | Server-enforced upload limits |
| `TESSERACT_CMD`, `OCR_MIN_CHARS_THRESHOLD`, `OCR_RENDER_DPI` | empty, `100`, `200` | OCR binary override & scanned-page detection |
| `SPACY_MODEL`, `EMBEDDING_MODEL_NAME` | `en_core_web_sm`, `sentence-transformers/all-MiniLM-L6-v2` | NLP/embedding model identifiers |
| `RATE_LIMIT_PARSE_PER_MINUTE`, `RATE_LIMIT_ANALYSIS_PER_MINUTE`, `RATE_LIMIT_ACCOUNT_DELETE_PER_MINUTE` | `30`, `20`, `5` | Additional per-IP/per-user limits (plus register/login/refresh/upload) |
| `RETENTION_REFRESH_SESSION_DAYS`, `RETENTION_ACTIVITY_DAYS`, `RETENTION_FAILED_RESUME_DAYS` | `7`, `90`, `7` | Cleanup TTLs for `retention_service.py` |
| `LLM_EXPLANATION_ENABLED`, `LLM_PROVIDER`, `LLM_API_KEY`, `LLM_API_URL` | `false`, `disabled`, empty | Optional explanation layer (**strictly OFF by default**) |
| `VITE_API_BASE_URL` | `http://localhost:8000/api/v1` | Public frontend API base URL (never put secrets in `VITE_*`) |

---

## Screenshots

### Live Wired App (Phase 10 & 12 — Offline Backend Mode)

*Honest disclosure: Backend was offline during capture, so the landing page displays the real `"Backend API Unreachable"` status badge with zero sample score cards.*

| Landing (`1440px`, Light) | Register Validation (`1440px`, Dark) | Auth Redirect (`360px`, Dark) |
| --- | --- | --- |
| ![Wired Landing Light](docs/screenshots/p10-landing-light.png) | ![Dark Register Validation](docs/screenshots/p10-register-error-dark.png) | ![Mobile Dark Login Redirect](docs/screenshots/p12-login-360-dark.png) |

### Phase 2 UI Design Showcase *(Sample Preview Data — Pre-API Wiring)*

*These screenshots illustrate the monochrome design system, filled SVG patterns, and responsive layouts with sample data from Phase 2. All sample data was removed from application code in Phase 10.*

| Dashboard (`1440px`, Light) | Match Results (`1440px`, Light) | Skill Gaps (`768px`, Dark) |
| --- | --- | --- |
| ![Phase 2 Dashboard Light](docs/screenshots/p2-dashboard-light.png) | ![Phase 2 Matches Light](docs/screenshots/p2-matches-light.png) | ![Phase 2 Skill Gaps Dark](docs/screenshots/p2-skill-gaps-768-dark.png) |

---

## Test Results

Full audit logs: [docs/TEST_REPORT.md](docs/TEST_REPORT.md) (Phase 12) and [docs/PHASE_13_REPORT.md](docs/PHASE_13_REPORT.md) (Phase 13).

| Check | Command | Result |
| --- | --- | --- |
| **Frontend Unit & Page Tests** | `npm.cmd test` (`vitest@5.1.2`) | **PASSED — `3/3` files, `30/30` tests (`9.13s`)** *(jsdom-only Recharts `width(0)/height(0)` warning)* |
| **Frontend Production Build** | `npm.cmd run build` (`vite@8.4.6`) | **PASSED — `367ms`, `0` warnings** (`index` `363.45 kB` / `117.17 kB` gzip; `BarChart` `413.42 kB` lazy) |
| **Frontend Dependency Audit** | `npm.cmd audit` (prod + dev) | **PASSED — `found 0 vulnerabilities`** |
| **Responsive & Theme Browser QA** | `http://localhost:5173` (`360px`, `768px`, `1440px`) | **PASSED** — `0` horizontal overflow, `0` non-API JS console errors, pure monochrome tokens |
| **Git Secret / Artifact Scan** | `git ls-files` | **PASSED** — `0` tracked `.env`, `.pem`, `.key`, `.pdf`, or `storage/` files |
| **Backend Pytest Suite** | `pytest -v` (`58` functions / `75` cases across `8` files) | **NOT RUN** — blocked (Python 3.12, PostgreSQL, Tesseract OCR not installed locally) |
| **Backend Dependency Audit** | `pip-audit -r requirements.txt` | **NOT RUN** — blocked (Python 3.12 not installed locally) |
| **NLP Eval & Live E2E Latency** | `python -m app.ai.evaluation`, `alembic upgrade head`, live `p50`/`p95` | **NOT RUN** — blocked (Python 3.12, PostgreSQL, Tesseract OCR not installed locally) |

---

## Live URL & Deployment Status

- **Live URL:** *Not deployed yet.*
- **Why:** Phase 14 free-tier limit analysis confirmed that **Render Free (`512 MB` RAM)** and **Railway Free (`500 MB` RAM)** will likely OOM on PyTorch + `all-MiniLM-L6-v2` + spaCy + Tesseract (~`700 MB–1.2 GB` peak), Render Free Postgres expires in **30 days**, and container disks are ephemeral.
- **Recommended target architecture (Path 1 approved — configs ready):** Vercel Hobby (frontend + `/api/v1/*` proxy rewrite) + **Google Cloud Run** (`us-central1`, Docker, `2 GiB` RAM, `1 vCPU`, `--min-instances 0 --max-instances 1`, port `8080`, `tesseract-ocr`, pre-cached `all-MiniLM-L6-v2`; billing card required for free tier) + **Neon Free PostgreSQL** (no expiry, `1 GB`) + **Cloudflare R2 Free** (`10 GB`, `$0` egress via `S3StorageBackend`) + optional **Sentry Developer Free** (`5,000` errors/mo, PII scrubbed). See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

---

## Limitations & Future Work

### Current Limitations
1. **Local runtime gap:** Python 3.12, PostgreSQL, and Tesseract OCR must be installed before running Alembic migrations, backend `pytest`, NLP precision/recall metrics, `pip-audit`, and the live register-to-report browser recording.
2. **In-memory rate limiter:** `InMemoryRateLimiter` protects a single backend worker process only.
3. **Synchronous matching & extraction:** PDF/OCR uses `run_in_threadpool` (non-blocking to the event loop) but still runs inside the request lifecycle rather than a dedicated worker queue.
4. **LLM explanation adapter:** Intentionally unwired and OFF by default (`LLM_EXPLANATION_ENABLED=false`) — deterministic summaries work offline with zero API cost.
5. **Skill taxonomy scope:** Covers `60` curated tech/soft skills and `27` relation edges; niche domain roles may need additional taxonomy entries.

### Future Work
- Complete Phase 14 deployment (`Dockerfile`, `vercel.json`, `boto3` for Cloudflare R2, Neon SSL config, optional Sentry) and run live URL smoke tests.
- Swap `InMemoryRateLimiter` to Redis and offload OCR/embedding jobs to a dedicated queue (e.g., Celery/Arq) for multi-worker scaling.
- Expand `skill_taxonomy.json`, `skill_relations.json`, and `labelled_resumes.json` to raise domain coverage and benchmark real Precision/Recall/F1.
- Add multi-resume comparison, cover-letter drafting (strictly opt-in), and scheduled GitHub Actions CI running Pytest + Vitest + `pip-audit` + `npm audit`.

---

## Documentation Index

- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) — Path 1 deployment runbook for Vercel Hobby, Google Cloud Run (Docker), Neon, Cloudflare R2, and Sentry
- [docs/INTERVIEW_NOTES.md](docs/INTERVIEW_NOTES.md) — technical Q&A covering architecture, NLP, scoring, auth, security, and trade-offs
- [docs/TEST_REPORT.md](docs/TEST_REPORT.md) — Phase 12 coverage matrix, fixes, and real outputs
- [docs/PHASE_13_REPORT.md](docs/PHASE_13_REPORT.md) — Phase 13 security, deletion, retention, and performance report
- [docs/diagrams.md](docs/diagrams.md) — Mermaid system, frontend, backend, AI, auth, and matching flow diagrams
- [docs/api-specification.md](docs/api-specification.md) — REST contracts and error envelope
- [docs/error-handling.md](docs/error-handling.md) — unified error design and safe logging rules
- [docs/architecture-tradeoffs.md](docs/architecture-tradeoffs.md) — storage, async tasks, and token storage trade-offs
- [docs/cross-domain-token-strategy.md](docs/cross-domain-token-strategy.md) — Vercel/Render cookie strategy
- [docs/design-system.md](docs/design-system.md) — monochrome design tokens and WCAG AA rules
- [docs/nlp-extraction-and-confidence.md](docs/nlp-extraction-and-confidence.md) — spaCy pipeline and confidence formulas
- [docs/matching-engine.md](docs/matching-engine.md) — scoring weights, relations graph, and rescaling
- [docs/learning-roadmap.md](docs/learning-roadmap.md) — gap prioritization and verified official resource links
- [docs/compatibility-and-setup.md](docs/compatibility-and-setup.md) — Windows/Python compatibility notes
- [DEVELOPMENT_PROGRESS.md](DEVELOPMENT_PROGRESS.md) — chronological phase-by-phase build log
