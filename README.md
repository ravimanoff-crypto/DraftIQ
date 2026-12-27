# DraftIQ — AI-Powered Resume Analyzer & Job Matching Platform

DraftIQ is a full-stack web application that lets a user upload a PDF resume, extract structured information and skills, compare it against job descriptions, inspect an explainable match score, review skill gaps, and follow recommended learning paths.

> **Current status:** **Phase 13 (Security, Privacy, Retention & Performance Review)** is complete (`30/30` Vitest passing, Vite build `367ms`, full `npm.cmd audit` `0` vulnerabilities, account deletion + retention + upload DoS guards + query pagination implemented). **Backend `pytest` (`73` collected cases), `pip-audit`, live `p50`/`p95` timings, and `alembic upgrade head` await installation of Python 3.12, PostgreSQL, and Tesseract OCR**. See [docs/PHASE_13_REPORT.md](docs/PHASE_13_REPORT.md) and [DEVELOPMENT_PROGRESS.md](DEVELOPMENT_PROGRESS.md).

---

## Locked Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | React (JavaScript), Vite, Tailwind CSS, Axios, Recharts |
| Backend | Python, FastAPI, Pydantic, SQLAlchemy, Alembic |
| NLP / ML | PyMuPDF, Tesseract OCR, spaCy, scikit-learn, Sentence Transformers |
| Database | PostgreSQL |
| Auth | JWT, secure password hashing, role checks where needed |
| Testing | Pytest (backend), Vitest + React Testing Library (frontend) |
| Deployment | Vercel (frontend), Render or Railway (backend), managed PostgreSQL |

Versions will be pinned once the toolchain is installed and Phase 1 begins.

---

## Design Direction

Monochrome, macOS-inspired UI using only black, white, and neutral grays — **no accent colors**. Full light and dark themes via CSS design tokens, pill-shaped buttons, accessible macOS-style `role="switch"` toggles, 16px card radius, 12px input radius, WCAG AA contrast, reduced-motion support, and 360px-to-desktop responsiveness. Status is always communicated with icons, text labels, line weight, fill patterns, and gray shades — never shade alone. See [docs/design-system.md](docs/design-system.md).

---

## Folder Structure

```text
DraftIQ/
├── backend/
│   ├── alembic/versions/   # Database schema migrations (Alembic)
│   ├── app/
│   │   ├── ai/             # PDF extraction, OCR, spaCy NER, TF-IDF, embeddings, scoring
│   │   ├── core/           # Settings, security/JWT, database session, logging config
│   │   ├── models/         # SQLAlchemy ORM table definitions
│   │   ├── routes/         # Thin FastAPI HTTP route handlers
│   │   ├── schemas/        # Pydantic request/response contracts
│   │   └── services/       # Business logic separating routes from DB/AI details
│   ├── storage/            # Private local upload dir (gitignored except .gitkeep)
│   └── tests/              # Pytest unit and integration tests
├── frontend/
│   ├── public/             # Static assets served as-is
│   └── src/
│       ├── api/            # Axios client and endpoint helpers
│       ├── components/     # Reusable UI primitives (Button, Toggle, Card, charts)
│       ├── context/        # Theme and auth React context
│       ├── pages/          # Route-level screens
│       ├── styles/         # CSS variables (light/dark tokens) and base styles
│       ├── test/           # Vitest + React Testing Library setup and specs
│       └── utils/          # Small pure helpers (formatting, validation)
├── docs/
│   ├── api-specification.md
│   ├── architecture.md
│   ├── architecture-tradeoffs.md
│   ├── compatibility-and-setup.md
│   ├── design-system.md
│   ├── diagrams.md
│   ├── error-handling.md
│   ├── feature-matrix.md
│   └── implementation-plan.md
├── .env.example            # Template for environment variables (no real secrets)
├── .gitignore
├── DEVELOPMENT_PROGRESS.md # Phase-by-phase progress log
└── README.md
```

---

## Documentation Index

- [Architecture Diagrams & ER Diagram](docs/diagrams.md) — system, frontend, backend, AI pipeline, auth, resume processing, job matching, and PostgreSQL ER Mermaid diagrams
- [REST API Specification](docs/api-specification.md) — `/api/v1` endpoints, auth/roles, request/response payloads, errors
- [Error-Handling Design](docs/error-handling.md) — unified error envelope, error codes, edge cases, logging redaction, monochrome status rules
- [Architectural Trade-Offs](docs/architecture-tradeoffs.md) — file storage, background processing, and token storage decisions
- [Feature Traceability Matrix](docs/feature-matrix.md) — maps every feature to endpoints, tables, backend/frontend modules, and tests
- [Phase 12 Test & QA Audit Report](docs/TEST_REPORT.md) — coverage matrix, fixes applied, real command outputs, and open environment blockers
- [Phase 13 Security, Retention & Performance Report](docs/PHASE_13_REPORT.md) — findings by severity, before/after results, and open runtime benchmark blockers
- [Architecture Overview](docs/architecture.md) — what each folder does and why layers stay separate
- [Skill-Gap Roadmap & Verified Resources](docs/learning-roadmap.md) — mandatory/preferred ranking, prerequisite order, live-verified docs links, optional LLM layer
- [Hybrid Matching Engine](docs/matching-engine.md) — pure 5-component scoring weights, related-skill partial credit, rescaling & singleton embedder
- [NLP Extraction & Confidence Scoring](docs/nlp-extraction-and-confidence.md) — spaCy PhraseMatcher disambiguation, confidence rubric, evaluation & correction API
- [Cross-Domain Secure Token Strategy](docs/cross-domain-token-strategy.md) — Vercel ↔ Render/Railway auth, proxy recommendation, CSRF & reuse detection
- [Compatibility & Windows Setup Guide](docs/compatibility-and-setup.md) — verified tool audit, Python/ML risks, exact setup commands
- [Design System Specification](docs/design-system.md) — monochrome tokens, controls, accessibility rules
- [Implementation Plan & Roadmap](docs/implementation-plan.md) — phased roadmap (Phases 0–8) and working rules
- [Development Progress](DEVELOPMENT_PROGRESS.md) — live status after each phase

---

## Quick Start (After Tool Installation)

1. Install missing system tools using the exact commands in [docs/compatibility-and-setup.md](docs/compatibility-and-setup.md).
2. Copy `.env.example` to `.env` (never commit `.env`).
3. Re-run the Phase 0 verification command to confirm every tool prints a valid version.
4. Review the Phase 1 design docs and approve **Phase 2** to begin backend/frontend scaffolding.

---

## Security & Privacy Rules

- Never commit `.env`, secrets, JWT keys, passwords, or uploaded PDF resumes (`backend/storage/` is gitignored).
- Never log passwords, tokens, or raw resume text.
- Clearly label any sample job descriptions or curated learning-path catalog entries as sample data.
