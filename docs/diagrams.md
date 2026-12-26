# System, Architecture, Flow & ER Diagrams (Phase 1)

All diagrams use Mermaid so they render directly in GitHub, VS Code, and Markdown viewers. Each diagram is followed by a short plain-language summary.

---

## 1. System Architecture Diagram

```mermaid
flowchart LR
    User["User Browser (360px to Desktop)"]
    FE["Frontend: React + Vite + Tailwind (Vercel)"]
    API["Backend: FastAPI REST API (Render or Railway)"]
    DB[("PostgreSQL (Managed in Prod)")]
    Store["Private File Storage (Local Dev Disk / S3-Compatible Prod)"]
    Runner["Background Task Runner (Dev: FastAPI Task / Scale: Worker)"]
    AI["NLP and ML Pipeline (PyMuPDF, Tesseract, spaCy, scikit-learn, MiniLM)"]

    User -->|"HTTPS UI"| FE
    FE -->|"HTTPS JSON + multipart PDF (Axios)"| API
    API -->|"SQLAlchemy + Alembic"| DB
    API -->|"Save / Stream / Delete PDF"| Store
    API -->|"Enqueue extraction job"| Runner
    Runner -->|"Read PDF bytes"| Store
    Runner -->|"Extract text and skills"| AI
    Runner -->|"Persist parsed analysis and status"| DB
    API -->|"Run hybrid match scoring"| AI
    AI -->|"Read skill taxonomy / model cache"| DB
```

*Why it looks like this:* The browser never talks directly to PostgreSQL, storage, or ML models. Everything passes through FastAPI so auth, validation, rate limits, and privacy rules stay in one enforceable place.

---

## 2. Frontend Architecture Diagram

```mermaid
flowchart TD
    Main["main.jsx (Mount App + Theme Bootstrap)"]
    EB["ErrorBoundary"]
    ThemeCtx["ThemeContext (light / dark tokens + localStorage)"]
    AuthCtx["AuthContext (in-memory access JWT + silent refresh)"]
    Router["App Router"]

    subgraph Layouts["Shell and Guards"]
        Shell["AppShell (Header, Nav, ThemeToggle switch, 360px Drawer)"]
        Guard["ProtectedRoute (user / admin)"]
    end

    subgraph Pages["Route-Level Pages (src/pages)"]
        PAuth["LoginPage / RegisterPage"]
        PDash["DashboardPage (summary + recent matches)"]
        PResumes["ResumesPage (upload PDF, status, skill editor)"]
        PJobs["JobsPage (JD CRUD + clearly labeled sample JDs)"]
        PMatch["MatchPage (run match, explainable score, Recharts)"]
        PLearn["LearningPathPage (skill gaps + sample catalog)"]
        PAdmin["AdminPage (taxonomy, resources, users, system status)"]
        PSettings["ProfilePage (name, theme switch, logout)"]
    end

    subgraph UI["Reusable Monochrome Primitives (src/components)"]
        Btn["PillButton (primary/secondary, all states)"]
        Toggle["SwitchToggle (role=switch, 200ms, reduced-motion)"]
        Card["Card (16px radius) / Input (12px radius)"]
        Status["StatusBadge (icon + text + border style)"]
        Charts["MonochromeCharts (Recharts + SVG fill patterns)"]
    end

    API["src/api/client.js (Axios, auth header, single-flight refresh, error parser)"]
    Utils["src/utils (validators, formatters, chart patterns)"]
    Tokens["src/styles/tokens.css (CSS variables: light and dark)"]

    Main --> EB --> ThemeCtx --> AuthCtx --> Router
    Router --> PAuth
    Router --> Guard --> Shell
    Shell --> PDash & PResumes & PJobs & PMatch & PLearn & PAdmin & PSettings
    Pages --> UI
    Pages --> API
    Pages --> Utils
    ThemeCtx --> Tokens
    UI --> Tokens
    API -->|"401 refresh trigger"| AuthCtx
```

*Why it looks like this:* Pages compose reusable monochrome UI primitives instead of duplicating styling or API logic. All HTTP concerns (base URL, Bearer token injection, error normalization, single-flight refresh) live in one Axios module.

---

## 3. Backend Architecture Diagram

```mermaid
flowchart LR
    Req["HTTP Request"]
    MW["Middleware (Request ID, CORS, Security Headers, Safe Logging)"]
    Core["app/core (config, security, database, errors, logging)"]

    subgraph Routes["app/routes (Thin HTTP Layer)"]
        RHealth["health.py"]
        RAuth["auth.py"]
        RResumes["resumes.py"]
        RSkills["skills.py"]
        RJobs["jobs.py"]
        RMatches["matches.py"]
        RLearn["learning.py"]
        RAdmin["admin.py"]
    end

    Schemas["app/schemas (Pydantic Request and Response Contracts)"]

    subgraph Services["app/services (Business Logic Layer)"]
        SAuth["auth_service.py"]
        SResume["resume_service.py"]
        SStore["storage_service.py"]
        SJob["job_service.py"]
        SMatch["match_service.py"]
        SLearn["learning_service.py"]
        SAdmin["admin_service.py"]
        SRunner["task_runner.py"]
        SAudit["audit_service.py"]
    end

    subgraph AI["app/ai (Pure NLP and ML Layer)"]
        AIPdf["pdf_extractor.py"]
        AIOcr["ocr_engine.py"]
        AIParse["resume_parser.py"]
        AISkills["skill_extractor.py"]
        AIScore["matcher.py"]
        AIEmbed["embeddings.py"]
    end

    Models["app/models (SQLAlchemy ORM)"]
    Alembic["alembic/versions (Schema Migrations)"]
    PG[("PostgreSQL")]
    Disk["Private Storage"]

    Req --> MW --> Routes
    Routes -->|"Depends()"| Core
    Routes <-->|"Validate / Serialize"| Schemas
    Routes --> Services
    Services --> AI
    Services --> Models
    Services --> SStore --> Disk
    Services --> SRunner
    Models --> PG
    Alembic -.->|"Evolves schema"| PG
```

*Why it looks like this:* Routes stay short and easy to audit, services own business rules and ownership checks, `app/ai` never touches HTTP or database sessions directly, and `storage_service.py` lets us swap local disk for S3-compatible storage later without rewriting routes.

---

## 4. AI / NLP Pipeline Diagram

```mermaid
flowchart TD
    In["Validated PDF Bytes"]
    Magic["Magic Byte Check (%PDF-) + Page Count Limit"]
    PyMuPDF["PyMuPDF Text Extraction (per page)"]
    Check{"Extracted chars >= OCR_MIN_CHARS_THRESHOLD?"}
    Tesseract["Tesseract OCR Fallback (render page to PNG, run OCR)"]
    OcrAvail{"Tesseract binary installed?"}
    NeedsOcr["Status: needs_ocr (return clear actionable error code)"]
    Clean["Text Normalization (whitespace, unicode, header dedup)"]
    Sections["Section Parser (summary, experience, education, projects, certs)"]
    NER["spaCy NER (name, org, dates, experience estimate)"]
    SkillTax["Skill Extractor (taxonomy lookup + alias match + fuzzy rules)"]
    Persist["Return Structured Resume Analysis + Confidence Scores"]

    JDIn["Job Description Text"]
    JDSkill["JD Skill Extractor (required vs preferred sections)"]

    subgraph Match["Hybrid Explainable Matching"]
        Cov["1. Skill Coverage Score (weighted required vs preferred)"]
        TFIDF["2. Lexical Similarity (scikit-learn TF-IDF cosine)"]
        Emb["3. Semantic Similarity (Sentence Transformers MiniLM cosine)"]
        Exp["4. Experience Fit Score (optional heuristic if parsed)"]
        Blend["Weighted Score Combiner (0 to 100)"]
        Explain["Explainability Builder (matched, missing, rationale, terms)"]
        GapRank["Gap Prioritizer (required > preferred, frequency weight)"]
    end

    Out["Match Result + Ranked Gaps + Mapped Learning Resources"]

    In --> Magic --> PyMuPDF --> Check
    Check -->|"Yes (native text)"| Clean
    Check -->|"No (scanned / image page)"| OcrAvail
    OcrAvail -->|"Yes"| Tesseract --> Clean
    OcrAvail -->|"No"| NeedsOcr
    Clean --> Sections --> Persist
    Clean --> NER --> Persist
    Clean --> SkillTax --> Persist

    JDIn --> JDSkill --> Cov
    Persist --> Cov
    Persist --> TFIDF
    Persist --> Emb
    Persist --> Exp
    JDIn --> TFIDF
    JDIn --> Emb
    JDIn --> Exp
    Cov & TFIDF & Emb & Exp --> Blend --> Explain --> GapRank --> Out
```

*Why it looks like this:* Native PDFs skip OCR so they stay fast. Combining three distinct signals (explicit skills, TF-IDF keywords, semantic embeddings) makes the score both resilient to paraphrasing and explainable to a human candidate.

---

## 5. Authentication Flow Diagram

```mermaid
sequenceDiagram
    autonumber
    actor U as User
    participant FE as React Frontend
    participant API as FastAPI auth routes
    participant SVC as auth_service + security
    participant DB as PostgreSQL

    Note over U,DB: Registration
    U->>FE: Submit email, full_name, password
    FE->>API: POST /api/v1/auth/register
    API->>SVC: Validate schema, check email uniqueness
    SVC->>SVC: Hash password (Argon2id or bcrypt)
    SVC->>DB: INSERT users (role='user')
    DB-->>SVC: Created user
    SVC->>DB: INSERT refresh_sessions (hashed opaque token)
    API-->>FE: 201 Created + access JWT (body) + refresh cookie (httpOnly)
    FE->>FE: Keep access JWT in memory only

    Note over U,DB: Login
    U->>FE: Submit email, password
    FE->>API: POST /api/v1/auth/login
    API->>SVC: Verify password hash (constant-time)
    alt Invalid credentials
        SVC-->>API: InvalidCredentialsError
        API-->>FE: 401 INVALID_CREDENTIALS (generic message)
    else Valid credentials
        SVC->>DB: INSERT refresh_sessions (hashed token, expires_at)
        API-->>FE: 200 OK + access JWT (15m) + Set-Cookie refresh (7d, httpOnly)
    end

    Note over U,DB: Protected Request and Single-Flight Refresh
    FE->>API: GET /api/v1/resumes (Authorization: Bearer access_jwt)
    API->>SVC: Verify JWT signature, exp, role
    alt Access JWT expired
        API-->>FE: 401 TOKEN_EXPIRED
        FE->>API: POST /api/v1/auth/refresh (sends httpOnly cookie)
        API->>DB: Lookup hashed refresh token (not revoked, not expired)
        alt Refresh valid
            SVC->>DB: Revoke old token, INSERT rotated token
            API-->>FE: 200 OK + new access JWT + rotated refresh cookie
            FE->>API: Retry original GET /api/v1/resumes once
            API-->>FE: 200 OK + resume list
        else Refresh revoked or expired
            API-->>FE: 401 REFRESH_INVALID (clear cookie)
            FE->>FE: Clear auth state, redirect to /login
        end
    else Role insufficient (e.g. non-admin hits /admin/*)
        API-->>FE: 403 FORBIDDEN
    else Authorized
        API-->>FE: 200 OK + data
    end

    Note over U,DB: Logout
    U->>FE: Click Log out
    FE->>API: POST /api/v1/auth/logout
    API->>DB: Mark refresh_sessions.revoked_at = now()
    API-->>FE: 204 No Content (clear refresh cookie)
    FE->>FE: Clear in-memory access JWT
```

*Why it looks like this:* Short-lived access tokens stay in JavaScript memory (harder for XSS to steal persistently), while long-lived rotating refresh tokens stay in `httpOnly` cookies and are hashed in PostgreSQL so logout and compromise revocation actually work.

---

## 6. Resume Processing Flow Diagram

```mermaid
sequenceDiagram
    autonumber
    actor U as User
    participant FE as ResumesPage
    participant API as resumes.py
    participant SVC as resume_service.py
    participant ST as storage_service.py
    participant RUN as task_runner.py
    participant AI as pdf_extractor / ocr / parser / skills
    participant DB as PostgreSQL

    U->>FE: Select PDF file and click Upload
    FE->>FE: Pre-check extension and size (<= MAX_UPLOAD_SIZE_MB)
    FE->>API: POST /api/v1/resumes (multipart/form-data)
    API->>SVC: Validate auth, size, MIME, magic bytes (%PDF-), SHA-256
    alt Validation fails
        API-->>FE: 400 / 413 / 415 structured error
    else Valid PDF
        SVC->>ST: Write file under UUID storage_key (never raw filename)
        SVC->>DB: INSERT resumes (status='uploaded')
        SVC->>RUN: Schedule extraction (resume_id)
        API-->>FE: 202 Accepted (resume metadata, status='uploaded')

        RUN->>DB: UPDATE resumes SET status='processing'
        RUN->>ST: Read PDF bytes
        RUN->>AI: Extract text per page (PyMuPDF)
        alt Scanned pages below threshold
            AI->>AI: Attempt Tesseract OCR fallback
            alt Tesseract missing or fails
                RUN->>DB: UPDATE resumes SET status='needs_ocr', error_code='OCR_UNAVAILABLE'
            end
        end
        alt Extraction succeeds
            RUN->>AI: Clean text, parse sections/NER, extract skills
            RUN->>DB: UPSERT resume_analyses and resume_skills
            RUN->>DB: UPDATE resumes SET status='completed', extraction_method, page_count
        else Corrupt or encrypted PDF
            RUN->>DB: UPDATE resumes SET status='failed', error_code='PDF_UNREADABLE'
        end

        loop Poll while uploaded or processing
            FE->>API: GET /api/v1/resumes/{id}
            API-->>FE: Status + (when completed) parsed summary and skills
        end
    end
```

### Resume Status State Machine

```mermaid
stateDiagram-v2
    [*] --> uploaded
    uploaded --> processing: Extraction started
    processing --> completed: Text and skills saved
    processing --> needs_ocr: Scanned PDF and OCR unavailable
    processing --> failed: Corrupt, encrypted, or runtime error
    needs_ocr --> processing: User triggers reprocess after OCR setup
    failed --> processing: User triggers reprocess
    completed --> processing: User triggers reprocess
    completed --> [*]: User deletes resume
    needs_ocr --> [*]: User deletes resume
    failed --> [*]: User deletes resume
```

*Why it looks like this:* Returning `202 Accepted` with an explicit status state machine keeps the UI responsive and honest while separating fast upload checks from slower OCR/NLP work. If anything fails, the user sees an exact icon + label + recovery action (`Reprocess` or `Delete`).

---

## 7. Job Matching Flow Diagram

```mermaid
sequenceDiagram
    autonumber
    actor U as User
    participant FE as MatchPage
    participant API as matches.py
    participant SVC as match_service.py
    participant AI as matcher.py + embeddings.py
    participant LEARN as learning_service.py
    participant DB as PostgreSQL

    U->>FE: Pick completed resume + job description, click Run Match
    FE->>API: POST /api/v1/matches (resume_id, job_id)
    API->>SVC: Verify user owns resume AND can access job (owner or sample)
    alt Resume not completed or missing ownership
        API-->>FE: 404 or 409 RESUME_NOT_READY
    else Ready to match
        SVC->>DB: Load resume_analyses, resume_skills, jobs, job_skills
        SVC->>AI: Compute skill coverage, TF-IDF cosine, MiniLM semantic cosine
        AI-->>SVC: Sub-scores, weights, explanation_json, matched/missing skill list
        SVC->>DB: INSERT matches + match_skill_gaps (single transaction)
        SVC->>LEARN: Map missing skills to learning_resources (ordered by priority)
        LEARN->>DB: Query learning_resources by skill_id
        DB-->>LEARN: Ordered resources (flagged is_sample_catalog)
        SVC-->>API: Full MatchDetail response
        API-->>FE: 201 Created (scores, explanation, gaps, learning preview)
        FE->>FE: Render monochrome Recharts (patterns, stroke weights, labels)
    end
```

*Why it looks like this:* One transaction saves both the overall `matches` snapshot and its `match_skill_gaps`, so history remains reproducible even if the job description or skill taxonomy is edited later.

---

## 8. Database ER Diagram (PostgreSQL)

```mermaid
erDiagram
    users ||--o{ refresh_sessions : has
    users ||--o{ resumes : owns
    users ||--o{ jobs : creates
    users ||--o{ matches : runs
    users ||--o{ audit_logs : triggers

    resumes ||--o| resume_analyses : yields
    resumes ||--o{ resume_skills : contains
    skills ||--o{ resume_skills : classifies

    jobs ||--o{ job_skills : requires
    skills ||--o{ job_skills : classifies

    resumes ||--o{ matches : evaluated_in
    jobs ||--o{ matches : target_of
    matches ||--o{ match_skill_gaps : identifies
    skills ||--o{ match_skill_gaps : gaps_on

    skills ||--o{ learning_resources : recommended_for

    users {
        uuid id PK
        varchar email UK
        varchar full_name
        varchar password_hash
        varchar role
        boolean is_active
        varchar preferred_theme
        timestamptz created_at
        timestamptz updated_at
    }

    refresh_sessions {
        uuid id PK
        uuid user_id FK
        varchar token_hash UK
        timestamptz expires_at
        timestamptz revoked_at
        varchar user_agent
        timestamptz created_at
    }

    resumes {
        uuid id PK
        uuid user_id FK
        varchar original_filename
        varchar storage_key UK
        integer file_size_bytes
        varchar sha256_hash
        varchar mime_type
        varchar status
        varchar extraction_method
        integer page_count
        varchar error_code
        text error_message
        timestamptz created_at
        timestamptz updated_at
    }

    resume_analyses {
        uuid id PK
        uuid resume_id FK, UK
        text extracted_text
        varchar candidate_name
        varchar contact_email
        varchar contact_phone
        jsonb sections_json
        numeric experience_years
        varchar parser_version
        timestamptz created_at
        timestamptz updated_at
    }

    skills {
        uuid id PK
        varchar slug UK
        varchar name
        varchar category
        jsonb aliases_json
        boolean is_sample_seed
        timestamptz created_at
    }

    resume_skills {
        uuid id PK
        uuid resume_id FK
        uuid skill_id FK
        varchar source
        numeric confidence
        varchar evidence_snippet
    }

    jobs {
        uuid id PK
        uuid owner_user_id FK
        varchar title
        varchar company
        varchar location
        text raw_description
        varchar experience_level
        boolean is_sample
        timestamptz created_at
        timestamptz updated_at
    }

    job_skills {
        uuid id PK
        uuid job_id FK
        uuid skill_id FK
        varchar requirement_type
        numeric weight
    }

    matches {
        uuid id PK
        uuid user_id FK
        uuid resume_id FK
        uuid job_id FK
        numeric overall_score
        numeric skill_coverage_score
        numeric tfidf_score
        numeric semantic_score
        numeric experience_fit_score
        jsonb weights_json
        jsonb explanation_json
        varchar model_name
        timestamptz created_at
    }

    match_skill_gaps {
        uuid id PK
        uuid match_id FK
        uuid skill_id FK
        varchar status
        numeric priority_score
        text rationale
    }

    learning_resources {
        uuid id PK
        uuid skill_id FK
        varchar title
        varchar provider
        varchar url
        varchar resource_type
        varchar difficulty
        integer estimated_hours
        boolean is_sample_catalog
        timestamptz created_at
        timestamptz updated_at
    }

    audit_logs {
        uuid id PK
        uuid user_id FK
        varchar action
        varchar resource_type
        uuid resource_id
        integer status_code
        varchar request_id
        timestamptz created_at
    }
```

### Constraints, Indexes & Privacy Notes

| Table | Key Constraints / Indexes | Privacy / Deletion Rule |
| --- | --- | --- |
| `users` | `UNIQUE(lower(email))`; `CHECK(role IN ('user','admin'))`; `CHECK(preferred_theme IN ('light','dark'))` | Never expose `password_hash`; deleting a user cascades owned records. |
| `refresh_sessions` | `UNIQUE(token_hash)`; index `(user_id, expires_at)` | Stores SHA-256 hash only, never raw token. `ON DELETE CASCADE`. |
| `resumes` | `UNIQUE(storage_key)`; index `(user_id, created_at DESC)`; `CHECK(status IN ('uploaded','processing','completed','needs_ocr','failed'))` | `storage_key` is a server-generated UUID path. Deleting row also deletes file from storage. |
| `resume_analyses` | `UNIQUE(resume_id)` | Contains `extracted_text` — **never logged** and never exposed to other users or admin lists. `ON DELETE CASCADE`. |
| `skills` | `UNIQUE(slug)`; index `(category)` | Shared catalog; `is_sample_seed` marks seeded baseline skills. |
| `resume_skills` | `UNIQUE(resume_id, skill_id)`; index `(skill_id)` | `confidence` constrained `0.0..1.0`. `ON DELETE CASCADE`. |
| `jobs` | index `(owner_user_id, created_at DESC)`, index `(is_sample)` | `owner_user_id` nullable only for system/admin-seeded sample templates (`is_sample = true`). |
| `job_skills` | `UNIQUE(job_id, skill_id)` | `requirement_type IN ('required','preferred')`. `ON DELETE CASCADE`. |
| `matches` | index `(user_id, created_at DESC)`, index `(resume_id, job_id)` | Stores frozen `weights_json` + `explanation_json` snapshot for reproducibility. |
| `match_skill_gaps` | `UNIQUE(match_id, skill_id)` | `status IN ('matched','missing_required','missing_preferred')`. `ON DELETE CASCADE`. |
| `learning_resources` | index `(skill_id, difficulty)` | `is_sample_catalog` marks curated starter resources transparently. |
| `audit_logs` | index `(created_at DESC)`, index `(user_id, action)` | Metadata only — **never** stores passwords, tokens, or resume text. `user_id` uses `ON DELETE SET NULL`. |
