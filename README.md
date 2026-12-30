# DraftIQ — Frontend-Only Resume Analyzer

A monochrome, privacy-first resume analyzer that runs directly in your browser. Upload a PDF resume to get:
1. A deterministic **Resume quality score** out of `100` with an explainable category breakdown.
2. A clear **summary** of the resume (via your own Gemini API key).
3. Practical **tips** to improve it, grounded strictly in your resume facts.

No accounts. No database. No backend server.

> **Branch note:** The earlier full-stack FastAPI + PostgreSQL version is preserved intact on the `backup-with-backend` branch (commit `c94ab97`).

---

## Status

**Phase E automated verification complete — interactive browser QA & Vercel deployment pending.**

| Phase | Scope | Status |
|---|---|---|
| **A** | Backup branch, remove backend/auth/API/old docs/unused deps, verify build & tests, rewrite docs | Complete *(leftover `backend/.venv/` awaits stopping old `uvicorn` process)* |
| **B** | Design tokens cleanup, components, and 3 screens with clearly labeled `"Sample"` data | Complete |
| **C** | Client-side PDF extraction (`pdfjs-dist@6.5.438`) and deterministic rule-based scoring + unit tests | Complete |
| **D** | BYOK Gemini integration (`@google/genai@3.12.0`, `gemini-3.8-flash`), consent modal, JSON validation/retry, error states | Complete |
| **E** | Deep secret scan, `pdfjs-dist` v6 fix, preview/MIME probe, `npm audit` | Automated checks complete *(browser E2E & Vercel live deploy pending)* |

---

## Current Stack

- **UI:** React `19.3.1` (JavaScript), Vite `8.4.6`, Tailwind CSS `4.3.5` (`@tailwindcss/vite`)
- **Routing & Icons:** `react-router-dom` `7.18.8`, `lucide-react` `1.96.0`
- **PDF Extraction:** `pdfjs-dist` `6.5.438` (client-side only, lazy-loaded with local Vite `?url` worker)
- **AI (BYOK):** `@google/genai` `3.12.0` (lazy-loaded, `gemini-3.8-flash` configured solely in `frontend/src/config/gemini.js`)
- **Testing:** Vitest `5.1.2`, React Testing Library `16.3.3`, `@testing-library/jest-dom` `8.0.0`, `@testing-library/user-event` `14.6.15`, `jsdom` `31.3.0`

---

## Privacy & API Key Model

- There are **no `.env` or `VITE_*` secrets** in this project.
- Users enter their own Gemini API key inside **Settings**.
- Keys stay in **JavaScript memory by default**. An opt-in **"Remember on this device"** toggle (`localStorage`) will include a warning and a **"Remove key"** button.
- Resume text is never logged or placed in URLs. Before the first AI request, the app asks for consent and explains that resume text is sent to Google's Gemini API.
- Scoring runs locally in JavaScript with fixed rules so the score still works even without an API key.

---

## Resume Quality Score Breakdown (100 Points)

Calculated deterministically in JavaScript (not by the AI). Labeled **"Resume quality score"** — an estimate, not a real ATS result or hiring prediction.

| Category | Points |
|---|---|
| Contact details | 10 |
| Required sections (summary, education, experience or projects, skills) | 25 |
| Action verbs and measurable results | 25 |
| Skills clarity | 15 |
| Length and readability | 15 |
| Machine readability (selectable text, clean extraction) | 10 |
| **Total** | **100** |

---

## Project Structure

```text
DraftIQ/
├── AGENTS.md                 # Engineering, privacy, scoring, AI & phase rules
├── DEVELOPMENT_PROGRESS.md   # Phase log and verified test/build results
├── README.md
└── frontend/
    ├── index.html
    ├── package.json
    ├── vercel.json           # SPA fallback rewrite + security headers (no API proxy)
    ├── vite.config.js
    └── src/
        ├── App.jsx           # 3 routes: /, /results, /settings
        ├── main.jsx
        ├── context/
        │   └── ThemeContext.jsx
        ├── config/           # gemini.js (single source of truth for model name & prompt rules)
        ├── context/          # ThemeContext, SettingsContext (BYOK key/consent), AnalysisContext
        ├── components/       # Reusable monochrome UI primitives (+ ConsentModal)
        ├── data/             # Shared rubric constants + fictional Phase B Sample data
        ├── pages/            # ResumeUploadPage, ResultsPage, SettingsPage
        ├── styles/           # tokens.css & index.css
        ├── utils/            # pdfErrors, pdfExtractor, resumeScorer, aiErrors, aiSchema, geminiClient
        └── test/             # Vitest + React Testing Library suite
```

---

## Local Commands

Run from the repository root (`p:\DraftIQ`):

```powershell
# Start local dev server
npm.cmd --prefix frontend run dev

# Run unit and route tests
npm.cmd --prefix frontend test

# Build production bundle
npm.cmd --prefix frontend run build

# Preview production build
npm.cmd --prefix frontend run preview
```

---

## Latest Verification (Phase E)

- `npm.cmd --prefix frontend test` → **6/6 files, 42/42 tests passed** (`4.96s`)
- `npm.cmd --prefix frontend run build` → **Succeeded in `612ms`**, `0` warnings (`dist/assets/index-8veUW6lu.js` `298.74 kB` / `94.07 kB` gzip; lazy Gemini SDK `439.04 kB` / `81.56 kB` gzip; lazy PDF chunk `443.91 kB` / `133.28 kB` gzip + local worker `1,271.91 kB`)
- `npm.cmd --prefix frontend audit` → **`found 0 vulnerabilities`**
- Deep `frontend/dist/` secret scan → **`0` secrets / API keys / `VITE_*` / backend URLs**
- `vite preview` probes → `/`, `/results`, `/settings` (`200 text/html`), `pdf.worker.min-*.mjs` (`200 text/javascript`)

## Deploy to Vercel

1. Commit Phases A–E on `main` (keep `backup-with-backend` untouched).
2. In Vercel, import the repository with:
   - **Root Directory:** `frontend`
   - **Framework Preset:** `Vite`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
   - **Environment Variables:** *none required* (users bring their own Gemini API key in Settings)
3. [frontend/vercel.json](frontend/vercel.json) already configures SPA route fallback and security headers.
