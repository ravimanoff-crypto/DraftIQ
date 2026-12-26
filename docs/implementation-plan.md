# Implementation Plan (Phased Roadmap)

Only **one phase** is executed at a time. Each phase ends with tests run, `DEVELOPMENT_PROGRESS.md` updated, and an end-of-phase report waiting for user approval.

---

## Working Rules Summary

1. Execute only the approved phase; stop and wait for approval.
2. Inspect existing files before editing; never overwrite working code needlessly.
3. Plan before coding.
4. Keep modules small and separated (`routes`, `services`, `models`, `schemas`, `ai`, `core`).
5. Add and run tests with every feature; fix failures before finishing.
6. Never claim something works unless verified with a real command and output.
7. No fake APIs, hardcoded results, or dead buttons. Clearly label sample data.
8. All DB schema changes go through Alembic migrations.
9. Never commit or log secrets, tokens, passwords, or resume contents.
10. Report missing tools/dependencies with compatible options.
11. Ask before installing system software or running destructive commands.
12. Update `DEVELOPMENT_PROGRESS.md` after every phase.

---

## Phase Breakdown

- **Phase 0 — Environment Audit & Repo Scaffold (Current — awaiting missing tools)**
  - Verify OS, Python, pip, Node, npm, Git, PostgreSQL, Tesseract versions.
  - Document missing tools, Python vs. spaCy / PyTorch / Sentence Transformers / Node compatibility risks, and exact Windows setup commands.
  - Create empty folder structure, Git repo, `README.md`, `.gitignore`, `.env.example`, `docs/`, `DEVELOPMENT_PROGRESS.md`. **No application code.**
  - *Exit gate:* Every required tool verified by command + repo committed.

- **Phase 1 — App Skeleton & Monochrome Design System Shell**
  - Backend: FastAPI app (`core`, `models`, `schemas`, `services`, `routes`, `ai`), pinned `requirements.txt`, SQLAlchemy + Alembic baseline on PostgreSQL, `/api/health`, Pytest smoke tests.
  - Frontend: React (JS) + Vite + Tailwind + Axios + Recharts, pinned `package.json`, light/dark CSS tokens, pill buttons (all states), macOS `role="switch"` toggle, 16px cards / 12px inputs, 360px–desktop layout, Vitest + RTL smoke tests.

- **Phase 2 — Authentication & Role Checks**
  - User model + Alembic migration, secure password hashing, JWT tokens, role checks (`user`, `admin`), auth routes/services/schemas, login/register/protected routes in React, tests.

- **Phase 3 — Resume Upload & NLP Extraction Pipeline**
  - Validated PDF uploads (size, magic bytes, private storage), PyMuPDF text extraction, Tesseract OCR fallback for scanned PDFs, spaCy + skill taxonomy parsing, Alembic migration, upload + extracted preview UI, tests.

- **Phase 4 — Job Descriptions & Explainable Matching Engine**
  - Job CRUD + clearly labeled sample JD templates, hybrid scoring (skill overlap + TF-IDF via `scikit-learn` + `sentence-transformers` embeddings), explainable score breakdown, monochrome Recharts visuals (patterns, line weights, icons, labels), tests.

- **Phase 5 — Skill Gaps, Learning Paths & History**
  - Prioritized skill gaps, clearly labeled curated learning-path catalog, saved match history, exportable summary, tests.

- **Phase 6 — Hardening, Accessibility & QA Pass**
  - WCAG AA contrast audit (light & dark), keyboard/screen-reader pass, 360px responsive verification, security review (uploads, authz, rate limits, secret/log checks), full test suite.

- **Phase 7 — Deployment Prep & Launch Guide**
  - Vercel config (frontend), Render or Railway config + Dockerfile (backend), managed PostgreSQL migration runbook, env var checklist, smoke-test checklist.
