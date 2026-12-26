# Architecture Overview (Phase 0)

This document explains *why* DraftIQ is divided into small, focused folders before any application code is written. Separating responsibilities makes each module easier to read, test, debug, and change safely.

---

## High-Level Data Flow

```mermaid
flowchart LR
    UI["React Frontend (Vite + Tailwind)"] -->|"REST JSON / multipart PDF (Axios)"| Routes["FastAPI routes/"]
    Routes -->|"Validate with schemas/"| Services["services/ (Business Logic)"]
    Services -->|"Read / Write"| Models["models/ (SQLAlchemy -> PostgreSQL)"]
    Services -->|"Extract / Score"| AI["ai/ (PyMuPDF, OCR, spaCy, TF-IDF, Embeddings)"]
    AI -->|"Explainable breakdown"| Services
    Services -->|"Typed response"| Routes
    Routes -->|"JSON"| UI
```

---

## Backend (`backend/`)

| Folder | Responsibility (Plain Terms) | What Does *Not* Belong Here |
| --- | --- | --- |
| `app/core/` | App configuration (`.env`), database engine/session, JWT signing, password hashing, safe logging setup. | HTTP endpoints or ML logic. |
| `app/models/` | SQLAlchemy ORM classes that mirror PostgreSQL tables (`users`, `resumes`, `jobs`, `matches`, etc.). | Request validation or prompt/ML code. |
| `app/schemas/` | Pydantic models defining exact API inputs and outputs so bad data is rejected early. | SQL queries or file parsing. |
| `app/routes/` | Thin FastAPI endpoints: accept HTTP request, enforce auth/role dependency, call a service, return response. | Heavy business logic, raw SQL, or PDF parsing. |
| `app/services/` | Core workflows (register user, save resume metadata, orchestrate matching, build gap report). | HTTP status hacks or framework-specific globals. |
| `app/ai/` | Pure NLP/ML pipeline pieces: PDF text extraction (PyMuPDF), OCR fallback (Tesseract), section & skill parsing (spaCy + skill taxonomy), TF-IDF similarity (`scikit-learn`), semantic embeddings (`sentence-transformers`), explainable score combiner. | HTTP responses or direct DB sessions. |
| `alembic/versions/` | Versioned database migrations generated and reviewed whenever `models/` changes. | Manual one-off SQL edits in production. |
| `storage/` | Private local folder for uploaded PDFs during development (**gitignored** except `.gitkeep`). Production should use private object storage or ephemeral-safe storage documented in deployment phase. | Publicly served static files or committed resumes. |
| `tests/` | Pytest tests covering schemas, services, AI helpers, auth, and HTTP routes. | Tests that depend on real user secrets or commit real PDFs. |

---

## Frontend (`frontend/`)

| Folder | Responsibility (Plain Terms) |
| --- | --- |
| `public/` | Static files copied verbatim into the build output (favicon, manifest). |
| `src/styles/` | CSS custom properties (design tokens) for light & dark monochrome themes, typography, focus rings, reduced-motion rules. |
| `src/api/` | Single configured Axios instance (base URL, auth header, safe error handling) and typed endpoint wrapper functions. |
| `src/components/` | Small reusable UI components: pill `Button`, accessible macOS `Toggle` (`role="switch"`), `Card`, `Input`, status badges (icon + label), monochrome Recharts wrappers. |
| `src/context/` | App-wide state such as theme preference (light/dark, persisted in `localStorage`) and authenticated user session. |
| `src/pages/` | Screen-level views composing components and calling `api/` helpers (Dashboard, Upload Resume, Jobs, Match Results, Learning Paths, Auth). |
| `src/utils/` | Small pure functions (score formatting, client-side validation messages, accessible pattern helpers). |
| `src/test/` | Vitest + React Testing Library setup and component/page tests. |

---

## Key Design Decisions (Before Coding)

1. **PostgreSQL from day one:** We avoid SQLite drift so migrations, types, and queries match production (managed PostgreSQL).
2. **Explainable hybrid scoring (planned for Phase 4):** Instead of a black-box number, match score combines explicit skill overlap, lexical similarity (TF-IDF via `scikit-learn`), and semantic similarity (`sentence-transformers`), returning matched skills, missing skills, and weighted component contributions.
3. **Graceful OCR fallback (planned for Phase 3):** Native text PDFs extract quickly with PyMuPDF; only low-text/scanned pages invoke Tesseract OCR.
4. **Privacy by design:** Raw resume contents, passwords, and tokens are never logged and never committed to Git.
