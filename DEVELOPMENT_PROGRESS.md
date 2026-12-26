# Development Progress

## Current Phase: Phase 0 — Environment Audit & Repo Scaffold (**Partial / Blocked on Missing System Tools**)

Last updated: `2026-12-26`

---

### Done
- Inspected workspace `p:\DraftIQ` (only `.agent/` and `3d-web-dev.skill` existed; both left untouched and excluded via `.gitignore`).
- Executed OS and toolchain verification commands in Windows PowerShell 5.1:
  - **Verified:** Windows 11 Home Single Language (`10.0.26300`, Build `26300`, 64-bit), Node.js `v26.15.1`, `npm.cmd` `11.21.3`, Git `2.56.1.windows.2`, `winget` `v1.30.320`.
  - **Confirmed missing:** Python (`python`/`python3` are Microsoft Store stubs; `py` missing), `pip`/`pip3`, PostgreSQL (`psql`/`pg_isready`/`postgres` and service/dir absent), Tesseract OCR (`tesseract` and default install dir absent).
- Researched and documented compatibility risks (Python 3.12 vs. 3.13/3.14 for `spaCy`, `thinc`/`blis`/`NumPy 2.x`, `PyTorch`, `Sentence Transformers`, `PyMuPDF`/`pytesseract`, PostgreSQL `psycopg[binary]`, Node 26 vs. Vite/Vitest/`jsdom`, PowerShell `npm.ps1` execution policy).
- Created clean folder structure with `.gitkeep` placeholders (zero application code written).
- Created `README.md`, `.gitignore`, `.env.example`, `docs/architecture.md`, `docs/compatibility-and-setup.md`, `docs/design-system.md`, `docs/implementation-plan.md`, and `DEVELOPMENT_PROGRESS.md`.
- Initialized Git repository and committed Phase 0 scaffold files (see end-of-phase report for commit hash and command output).

### Files Changed / Created
- `.gitignore`
- `.env.example`
- `README.md`
- `DEVELOPMENT_PROGRESS.md`
- `docs/architecture.md`
- `docs/compatibility-and-setup.md`
- `docs/design-system.md`
- `docs/implementation-plan.md`
- `.gitkeep` markers under `backend/` (`alembic/versions`, `app/ai`, `app/core`, `app/models`, `app/routes`, `app/schemas`, `app/services`, `storage`, `tests`) and `frontend/` (`public`, `src/api`, `src/components`, `src/context`, `src/pages`, `src/styles`, `src/test`, `src/utils`).

### Tests & Verification Results
- No application tests exist yet (Phase 0 explicitly forbids application code).
- Environment check command passed (exit code `0`) and reported exact statuses above.

### Known Issues / Open Items (Blockers for Phase 0 Done Gate)
1. **Python 3.12 + `pip` not installed** — Windows Store alias stub only.
2. **PostgreSQL not installed** — neither local server/`psql` nor configured managed DB URL exists yet.
3. **Tesseract OCR not installed** — required for scanned PDF OCR fallback.
4. **PowerShell blocks `npm.ps1`** — use `npm.cmd` / `npx.cmd` unless the user opts to change `CurrentUser` execution policy.
5. **Global Git identity (`user.name` / `user.email`) is unset** — Phase 0 commit uses a repo-command-only placeholder author without altering global config.
6. **Node.js `v26.15.1` is very recent** — monitor for any `jsdom`/Vitest global collisions when pinning frontend packages in Phase 1.

### Remaining Tasks (To Complete Phase 0 Done Gate)
- [ ] User installs (or approves installing) Python 3.12, PostgreSQL 16/17 (or chooses managed PostgreSQL), and Tesseract OCR.
- [ ] Re-run verification commands (`py -3.12 --version`, `python --version`, `python -m pip --version`, `node --version`, `npm.cmd --version`, `git --version`, `psql --version`, `tesseract --version`) and record passing output here.
- [ ] User sets Git `user.name` / `user.email` (optional) before continuing.

### Next Phase
- **Phase 1 — App Skeleton & Monochrome Design System Shell** (do **not** start until Phase 0 tools are verified and user approves Phase 1).
