# Implementation Plan & Roadmap (Updated in Phase 1)

Only **one phase** is executed at a time. Each phase ends with verification commands/tests, a `DEVELOPMENT_PROGRESS.md` update, and an end-of-phase report waiting for user approval.

---

## Design Docs Reference (Created in Phase 1)

- [Diagrams (System, FE, BE, AI, Auth, Resume, Match, ER)](diagrams.md)
- [REST API Specification](api-specification.md)
- [Error-Handling & Resilience Design](error-handling.md)
- [Architectural Trade-Offs (Storage, Jobs, Tokens)](architecture-tradeoffs.md)
- [Feature Traceability Matrix](feature-matrix.md)
- [Monochrome Design System](design-system.md)
- [Compatibility & Windows Setup Guide](compatibility-and-setup.md)

---

## Phased Roadmap

| Phase | Scope | Key Deliverables | Exit Gate | Status |
| --- | --- | --- | --- | --- |
| **Phase 0** | Environment Audit & Repo Scaffold | OS/tool audit, compatibility notes, Windows setup guide, empty folder tree, Git repo, `.gitignore`, `.env.example`, `README.md`, `DEVELOPMENT_PROGRESS.md` | All required tools (`python`, `pip`, `node`, `npm.cmd`, `git`, `psql`, `tesseract`) verified + committed | **Partial** (repo committed `00e6e40`; Python, PostgreSQL, Tesseract pending install) |
| **Phase 1** | Architecture & Design (No App Code) | 8 Mermaid diagrams, full REST API spec, error-handling design, storage/worker/token trade-offs, feature traceability matrix, updated roadmap | Every feature maps to endpoint + table + module; design docs committed | **Complete (awaiting approval)** |
| **Phase 2** | Core Skeleton & Monochrome Design System Shell | FastAPI skeleton (`core/`, `models/`, `schemas/`, `routes/`, `services/`, `ai/`), pinned `requirements.txt`, SQLAlchemy + Alembic baseline, `/health*`, error envelope & redaction logger; React/Vite/Tailwind/Axios/Recharts shell, CSS tokens (light/dark), pill buttons (all states), `role="switch"` toggle, `ErrorBoundary`, 360px layout, smoke tests | `pytest` + `vitest` pass, Alembic connects to PostgreSQL, zero console/lint errors | Pending (requires Phase 0 tools) |
| **Phase 3** | Authentication, Refresh Sessions & Role Checks | `users`, `refresh_sessions`, `audit_logs` migration, Argon2id/bcrypt hashing, 15m in-memory JWT + rotating `httpOnly` refresh cookie, `Origin` check, `user`/`admin` guards, Login/Register/Profile UI, single-flight refresh in Axios | Auth unit + integration + RTL tests pass; no secrets logged | Pending |
| **Phase 4** | Resume Upload, Extraction, OCR & Skill Editing | `resumes`, `resume_analyses`, `skills`, `resume_skills` migrations + seeded sample taxonomy (`is_sample_seed`), `StorageService` (local dev), `TaskRunner`, PyMuPDF + Tesseract OCR fallback + spaCy parser, private file download/delete, Resumes UI + skill editor | Valid/corrupt/oversized/fake-extension/scanned-PDF tests pass; deletion cleans file + DB | Pending |
| **Phase 5** | Job Descriptions & Explainable Matching Engine | `jobs`, `job_skills`, `matches`, `match_skill_gaps` migrations + clearly labeled sample JDs (`is_sample`), JD CRUD, TF-IDF + MiniLM semantic + skill coverage hybrid scorer, explainable JSON breakdown, Markdown/JSON export, monochrome Recharts (patterns, stroke weights, icons, labels) | Score bounds, explainability, sample-read-only 403, owner scoping 404, chart RTL tests pass | Pending |
| **Phase 6** | Skill Gaps, Learning Paths & Admin Console | `learning_resources` migration + clearly labeled curated catalog (`is_sample_catalog`), prioritized gap-to-resource view, browse/filter UI, Admin CRUD (skills, resources) + users/audit/system status views | Admin 403 checks, gap ranking tests, catalog filters, zero PII leaks pass | Pending |
| **Phase 7** | Hardening, Accessibility & QA Pass | WCAG AA contrast audit (light & dark), keyboard & screen-reader checks, `prefers-reduced-motion` audit, 360px-to-desktop checks, rate limiting, security header & log-redaction audit, full test suite + coverage check | Zero critical/high findings; full backend + frontend tests green | Pending |
| **Phase 8** | Deployment Prep & Launch Guide | `S3StorageBackend` option, Vercel frontend config (+ `/api/*` same-site rewrite proxy recommendation), Render/Railway backend config + `Dockerfile`, managed PostgreSQL migration runbook, env var checklist, smoke-test checklist | Clean production build + documented rollback & post-deploy verification | Pending |

---

## Key Dependencies & Risks

1. **Phase 0 blocker before Phase 2:** Python 3.12, `pip`, PostgreSQL (local or managed URL), and Tesseract OCR must be verified before writing/running backend code.
2. **ML memory footprint:** PyTorch + `all-MiniLM-L6-v2` + spaCy need ~500 MB–1.2 GB+ RAM; load models lazily/once per worker and benchmark before choosing free vs. starter deploy tier.
3. **Cross-origin cookies in production:** Prefer Vercel rewrite `/api/*` -> backend so refresh cookies stay same-site (`SameSite=Lax; Secure; HttpOnly`).
4. **Node.js `v26.15.1` + `jsdom`:** Verify latest Vite/Vitest/`jsdom` patches in Phase 2 to avoid runtime global collisions.
5. **Working Rules:** Never skip tests, never hardcode fake API responses, label sample data explicitly, run all schema changes through Alembic, and never commit/log secrets or resume contents.
