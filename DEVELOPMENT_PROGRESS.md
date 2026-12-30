# Development Progress

Last updated: `2026-12-29`
Current status: **Phase E automated verification complete — interactive browser QA, live Gemini test, and Vercel deployment pending.**

> Earlier full-stack phases (FastAPI, PostgreSQL, JWT, job matching) are preserved intact on branch `backup-with-backend` (commit `c94ab97`).

---

## Phase E — Test & Deploy (Automated Checks Complete; Deploy & Browser QA Pending)

### What Changed / Fixed
- **Real `pdfjs-dist@6.5.438` verification caught a cleanup API mismatch:**
  - Running `pdfjs-dist@6.5.438` directly against a real synthetic 1-page PDF succeeded (`numPages=1`, `items=12`, first text `"Jordan Rivera"`) and verified corrupt input throws `InvalidPDFException` and empty PDFs return `0` items.
  - However, `doc.destroy` is **`undefined`** in `pdfjs-dist@6.5.438` — cleanup lives on `pdfDocument.cleanup()` and `loadingTask.destroy()`.
  - Updated `frontend/src/utils/pdfExtractor.js` (and `frontend/src/test/pdfExtractor.test.js`) to call `pdfDocument.cleanup()` and `loadingTask.destroy()` inside `finally` (keeping a fallback for `pdfDocument.destroy` if present).

### Verification Results (Fresh After Final Fix)
- **`npm.cmd --prefix frontend test`** (Vitest `5.1.2`): **6/6 files, 42/42 tests passed** (`4.96s`, `0` warnings).
- **`npm.cmd --prefix frontend run build`** (Vite `8.4.6`): **Succeeded in `612ms`**, `0` warnings.
  - Main bundle: `index-8veUW6lu.js` `298.74 kB` (`94.07 kB` gzip)
  - CSS: `index-CrUCWLiQ.css` `34.43 kB` (`7.20 kB` gzip)
  - Lazy chunks: Gemini SDK `web-CI3neObF.js` `439.04 kB` (`81.56 kB` gzip) | PDF `pdf-DMamtlx1.js` `443.91 kB` (`133.28 kB` gzip) | local worker `pdf.worker.min-CIqJB0yW.mjs` `1,271.91 kB`
- **`npm.cmd --prefix frontend audit`**: **`found 0 vulnerabilities`**.
- **Deep secret scan (`frontend/dist/**`):** `0` secrets, `0` `AIza` keys, `0` `VITE_*` vars, `0` `?key=`, `0` `api_key=`, `0` `postgres://`, `0` `run.app`, `0` `/api/v1` (only matches were Vite's own `vite__mapDeps` helper symbol).
- **Local preview HTTP probes (`vite preview`):**
  - `GET /` → `200`, `text/html`, `1599` bytes
  - `GET /results` → `200`, `text/html`, `1599` bytes
  - `GET /settings` → `200`, `text/html`, `1599` bytes
  - `GET /assets/pdf.worker.min-CIqJB0yW.mjs` → `200`, `text/javascript`, `1271915` bytes
- **Static accessibility & `360px` layout check (`frontend/src`):**
  - `0` `outline-none`, `0` `role="button"` nested hacks, `0` `console.log`, `0` `dangerouslySetInnerHTML` usages, `0` unguarded wide `min-w-[...]` layouts (only `Table.jsx` inside `overflow-x-auto`).
  - `0` colored Tailwind classes (pure monochrome).
- **Config check:** `frontend/vercel.json` contains clean SPA fallback rewrite (`/(.*)` → `/index.html`) and security headers (`nosniff`, `DENY`, `Referrer-Policy`, `Permissions-Policy`, `HSTS`).

### Still Open (Honest Gaps)
1. **Interactive browser walkthrough (desktop + `360px` mobile + light/dark + real PDFs + live Gemini key):** Not run by the agent in this session because the `browser` subagent is unavailable in this context. Run `npm.cmd --prefix frontend run dev` locally (or use `/browser` in a fresh session) to complete the visual & live-key checklist.
2. **Vercel deployment & live URL test:** `vercel` CLI is not installed on this machine and no Vercel plugin is connected, so deployment has **not** happened yet.
3. **Commit Phases A–E on `main`:** Changes from Phases A–E are still uncommitted on `main` (pre-pivot code remains preserved on `backup-with-backend` at `c94ab97`). Note: `git ls-files` still lists `.env.example` and `backend/storage/.gitkeep` in the HEAD index until Phases A–E are committed.
4. **Leftover locked `backend/.venv/` folder:** Still on disk until the old `uvicorn` process stops and `Remove-Item -LiteralPath backend -Recurse -Force` runs.

---

## Completed Earlier Phases
- **Phase A — Remove Backend Safely:** Created `backup-with-backend` (`c94ab97`), deleted backend/docs/env/auth/API/unused packages (`axios`, `recharts`), rewrote docs (`14/14` tests, `822ms` build).
- **Phase B — UI:** Cleaned design tokens, built `Dropzone`, `ScoreBreakdownCard`, `TipCard`, and 3 monochrome screens with clearly labeled `"Sample"` data (`20/20` tests, `597ms` build).
- **Phase C — PDF & Scoring:** Verified & installed `pdfjs-dist@6.5.438`, built `pdfErrors`, `pdfExtractor`, `resumeScorer`, `AnalysisContext` (`33/33` tests, `608ms` build).
- **Phase D — AI:** Verified & installed `@google/genai@3.12.0`, single-file `gemini-3.8-flash` config (`frontend/src/config/gemini.js`), confirmed `x-goog-api-key` header usage, `SettingsContext`, `ConsentModal`, strict JSON validation + 1 retry (`42/42` tests, `632ms` build).
