# DraftIQ — Technical Interview Notes (Q&A)

Concise, honest answers to likely system-design, NLP/ML, security, database, frontend, and operations questions based on the **actual code and trade-offs** in this repository.

---

## 1. Architecture & System Design

### Q1. Why separate `routes`, `services`, `models`, `schemas`, and `app/ai` instead of putting logic in FastAPI endpoints?
Each layer changes for a different reason and is tested differently. Routes handle HTTP status codes, dependencies, and rate limits. Services enforce ownership rules and DB transactions. Schemas prevent mass assignment (`extra="forbid"`). `app/ai/` has **zero FastAPI or SQLAlchemy imports** (enforced by an AST test in `test_matching_engine.py`), so you can benchmark NLP precision/recall, matching formulas, and roadmaps directly from Python or Pytest without spinning up HTTP or PostgreSQL.

### Q2. Why did the implemented database have 10 tables instead of the 12-table Phase 1 draft?
In Phase 1 (`docs/diagrams.md`), we sketched `resume_analyses`, `matches`, `match_skill_gaps`, `audit_logs`, and `learning_resources`. During Phase 4 implementation, we streamlined to **10 tables** (`users`, `refresh_sessions`, `skills`, `resumes`, `resume_skills`, `job_descriptions`, `job_skills`, `analysis_results`, `recommendations`, `user_activity`):
- Extracted text & `sections_json` live directly on `resumes` (deferred in list queries via SQLAlchemy `defer(...)` so `GET /resumes` stays light).
- Match results snapshot frozen `weights_json` and `explanation_json` (including match breakdown, roadmap, and deterministic explanation) on `analysis_results`, so past reports remain reproducible even if a job or taxonomy changes later.
- That eliminated extra 1:1 joins while keeping relational integrity (`resume_skills`, `job_skills`, `recommendations` normalized via FK constraints).

### Q3. Why is the embedding model loaded with a singleton registry, and why did you refuse silent TF-IDF fallback?
Loading `sentence-transformers/all-MiniLM-L6-v2` takes seconds and hundreds of MB of RAM — loading it per request would destroy latency and OOM the server. `EmbeddingModelRegistry` (`backend/app/ai/embeddings.py`) uses a thread-safe lock so each model name loads **once** per process, while accepting an injected `EmbedderProtocol` for deterministic unit tests. `allow_tfidf_only_fallback` defaults to **`False`** so a missing ML model fails loudly with `503 MODEL_UNAVAILABLE` rather than quietly changing score semantics behind the user's back.

### Q4. How do you handle file uploads if you scale past one server?
All file access goes through the `StorageBackend` protocol (`LocalStorageBackend` in dev, `S3StorageBackend` in prod with lazy `boto3` import). Files are saved under random UUID object keys (`<hex>.pdf`), never user filenames. On cloud hosts with ephemeral disks (Render, Railway, HF Spaces), switching `STORAGE_BACKEND=s3` moves PDFs to Cloudflare R2 (`10 GB` free, `$0` egress) without changing a single route.

### Q5. Why didn't you put Celery/Redis in MVP, and what breaks first at scale?
For an MVP/portfolio product, adding Redis + a separate Celery worker doubles deployment complexity and cost. In Phase 13 we offloaded blocking PDF/OCR calls in `upload_resume_pdf` using Starlette's `run_in_threadpool`, so the FastAPI event loop stays responsive. At scale, the first three things to upgrade are:
1. Swap `InMemoryRateLimiter` (single-process dict with stale-key pruning) to **Redis**.
2. Move OCR + embedding jobs onto a durable background queue with retry/dead-letter handling.
3. Add horizontal API workers once uploads and rate limits are externalized.

---

## 2. NLP & Matching Engine

### Q6. Why use spaCy `PhraseMatcher` + rules instead of asking an LLM to extract skills?
LLMs hallucinate skills, change outputs non-deterministically, cost money per call, expose candidate PII to third-party APIs, and add 1–5s latency. A curated taxonomy (`skill_taxonomy.json`, 60 skills) + spaCy `PhraseMatcher` + explicit regex/context rules is **fast, deterministic, free, private, auditable, and testable** with exact Precision/Recall/F1 (`evaluation.py`). An optional LLM explanation layer exists (`llm_explainer.py`), but it stays **off by default**.

### Q7. How did you avoid false positives like matching `"Java"` in `"JavaScript"` or `"go"` in `"ready to go"`?
- **Token-level matching:** spaCy matches tokens, not raw substrings — `["javascript"]` never matches `["java"]`.
- **Tokenizer special cases:** Keeps `C++`, `C#`, `.NET`, `CI/CD`, `Node.js`, and `React.js` intact as single tokens.
- **Longest-span overlap suppression + trailing-char guards:** `C++` and `C#` win over `C`; `C` rejects trailing `+`, `#`, `-`, `.`, `/`.
- **Case & context rules:** `R` requires uppercase + core skills section or nearby data-science clues (`Python`, `SQL`, `RStudio`, `statistics`). `Go` requires uppercase `"Go"` (or `"golang"`) and rejects English verb phrases. `github.com/<user>` URLs never produce a fake `Git` skill.
- **Collision-safe slugs:** During Phase 12 QA we caught a subtle bug where manual additions used `[^a-z0-9]+ -> '-'`, which collapsed `C`, `C++`, and `C#` into `"c"`. We fixed it on both backend (`app/core/slug.py`) and frontend (`src/utils/slug.js`).

### Q8. How is the NLP confidence score calculated, and why cap automatic matches at `0.99`?
It is an additive, transparent rubric (`confidence.py`):
`base` (`0.55` canonical / `0.50` synonym / `0.40` ambiguous short) + `section_bonus` (`0.08–0.25`) + `repeat_bonus` (`0.00–0.12`) + `context_bonus` (`0.08`), minus `0.15` penalty for ambiguous short tokens lacking context, discarded below `0.45`. Reserving **`1.00` strictly for `source="manual_edit"`** visually and programmatically separates human-verified facts from probabilistic NLP guesses.

### Q9. Walk through the matching score formula and why you exclude/rescale missing components.
Default weights: **50% Technical Skills** (`80%` mandatory, `20%` preferred), **20% Semantic Similarity** (`30%` TF-IDF cosine, `70%` MiniLM embedding cosine), **15% Experience**, **10% Education**, **5% Project Relevance**.
- If a JD omits education requirements or a resume omits projects, scoring them `0` would unfairly penalize candidates, and scoring them `100` would inflate scores. Instead, we exclude missing components, rescale the remaining weights to sum to `1.0`, and explicitly show **`data_coverage.percent`** (e.g., `"Based on 85% of configured signals"`).
- **Policy guarantee:** Related skills (`FastAPI ↔ Flask`) earn partial credit and are always shown **separately** from exact matches. Semantic similarity measures prose alignment only and **never** proves a candidate has a skill.

### Q10. How did you prevent hallucinated learning links?
Every URL in `curated_resources.json` (`48` links across `46` skills) was checked live with HTTP `GET` (`Invoke-WebRequest`) on `2026-12-27` to confirm HTTP `200` HTTPS official docs. Broken/403/redirected links (`aws` 404, `spring-boot` 308, `mysql` 403) were replaced or intentionally omitted rather than invented. On the UI, links always render with `target="_blank" rel="noreferrer noopener"`.

---

## 3. Authentication, Security & Privacy

### Q11. Why store the access JWT in memory and the refresh token in an `HttpOnly` cookie?
- `localStorage` is readable by any XSS script; keeping the **15-minute access JWT strictly in JS memory** removes persistent theft via XSS.
- Keeping the **7-day opaque refresh token** in an `HttpOnly; SameSite; Secure` cookie (scoped to `Path=/api/v1/auth`) prevents JS access while allowing seamless silent restore on reload.
- Hashing refresh tokens with **SHA-256** in PostgreSQL lets us revoke sessions on logout and detect stolen-token reuse: presenting a rotated/revoked token revokes the entire `family_id` session chain immediately!
- **Cross-domain trade-off:** Browsers block third-party cookies increasingly aggressively. Our preferred production setup puts a **Vercel `/api/v1/*` rewrite proxy** in front of the backend so cookies stay first-party `SameSite=Lax; Secure; HttpOnly`, with `SameSite=None; Secure; Partitioned` as the fallback (`docs/cross-domain-token-strategy.md`).

### Q12. What happens if two API calls hit `401 TOKEN_EXPIRED` at the exact same millisecond?
With naive Axios interceptors, both calls trigger `POST /auth/refresh` — the second sends the now-rotated old token, triggers **reuse detection**, and logs the user out! In `frontend/src/api/client.js`, we share one in-flight `refreshPromise` (**single-flight refresh**), wait once, update memory, and retry both queued requests once with the fresh Bearer token. Covered by `apiClient.test.js`.

### Q13. Why return `404` instead of `403` when User A requests User B's resume ID?
Returning `403 Forbidden` confirms that the UUID exists in the database (resource-ID enumeration). Scoping every private query with `WHERE id = :id AND user_id = :current_user_id` and raising `404 RESOURCE_NOT_FOUND` hides whether another user's record exists.

### Q14. What prevents malicious PDF uploads from crashing or exploiting the server?
Defense in depth:
1. Early `Content-Length` rejection (`413`) + bounded `file.read(max_bytes + 1)` (`5 MB` cap).
2. Real `%PDF-` magic-byte check + MIME allowlist (disguised `.txt`/`.exe` rejected with `415`).
3. PyMuPDF parses metadata to reject encrypted, corrupt, empty, `>15`-page, and extreme/`NaN` geometry (`>10,000 pt`) PDFs.
4. `ocr_pdf_page` dynamically scales DPI so grayscale rendering never exceeds **`16_000_000` pixels** (~16 MB RAM), stopping PDF decompression bombs.
5. Random UUID storage keys prevent path traversal; downloads use sanitized filenames + `Content-Disposition: attachment` + `X-Content-Type-Options: nosniff`.

### Q15. How do you handle GDPR-style account deletion and data retention?
- `DELETE /api/v1/auth/me` requires **password confirmation** (so a stolen short-lived JWT alone cannot wipe an account), collects all `storage_key`s, deletes the `User` row (cascading resumes, jobs, analyses, refresh sessions, and owned recommendations while setting `user_activity.user_id = NULL` so audit metadata stays anonymized), clears the refresh cookie, and deletes every private PDF file after DB commit.
- `app/services/retention_service.py` (CLI or admin-only endpoint) deletes expired/revoked refresh sessions (`7d`), old activity rows (`90d`), and stale `failed` uploads + private PDFs (`7d`).

### Q16. How do logs avoid leaking passwords, JWTs, or resume text?
`RedactionFilter` (`backend/app/core/logging.py`) scrubs `Bearer` headers, `password`, `token`, `cookie`, `database_url`, `draftiq_refresh`, `api_key`, `llm_api_key`, `s3_secret_access_key`, `secret_key`, and raw `eyJ...` JWTs, and overwrites blocked extra fields (`extracted_text`, `resume_text`, `raw_resume`). `main.py` sanitizes incoming `X-Request-ID` headers (`^[A-Za-z0-9._-]{1,64}$`) to prevent log injection. FastAPI `422` handlers strip submitted field values so bad passwords never echo back.

---

## 4. Frontend Craft, Bugs Caught & Accessibility

### Q17. How do you communicate status and charts without any accent colors?
Every status uses **three independent channels**: icon (e.g., `CheckCircle2`, `AlertTriangle`, `XCircle`), explicit text label, and border/weight styling — never gray shade alone. Recharts bars use distinct **SVG `<pattern>` fills** (solid, diagonal hatch, dot grid, vertical stripes, outline) plus labels, legends, and tooltips, meeting WCAG AA contrast in both `#FFFFFF` light and `#000000` dark themes.

### Q18. Name 3 real bugs caught during testing/QA and how you fixed them.
1. **`Modal.jsx` focus-steal bug (Phase 7):** `useEffect([open, onClose])` re-ran on every keystroke (inline `onClose` prop) and focused the close `X` button first, so pressing Space while typing closed the modal! Fixed with an `onCloseRef`, `[open]`-only dependency, and focusing form inputs before action buttons.
2. **SPA navigation wiping access JWT (Phase 12):** Four empty-state buttons used `window.location.href = '/...'`, triggering full page reloads that dropped the in-memory JWT. Replaced all four with React Router `useNavigate()`.
3. **`MatchResultsPage` refetch race & `ProfilePage` delete redirect race (Phases 12–13):** Putting `?id=` inside `loadData`'s dependency wiped newly computed match results after `setParams({ id })`; setting `user = null` before `navigate('/')` raced with `ProtectedRoute` redirecting to `/login`. Both caught directly by Vitest and fixed cleanly.

### Q19. Why did the Vite bundle shrink from `857.44 kB` to `363.45 kB`?
Before Phase 12, all 13 pages and Recharts were eagerly bundled into one chunk (`>500 kB` warning). Switching routes to `React.lazy()` + `<Suspense>` split each page to `2.4–22 kB` and isolated `BarChart` (`413.42 kB`) so Landing/Login/Register never download charting code.

---

## 5. Deployment & Honest Gaps

### Q20. Why can't you just deploy the backend on Render Free (`512 MB` RAM) with Render Free Postgres?
Three verified free-tier blockers:
1. **RAM:** CPU PyTorch + `all-MiniLM-L6-v2` + spaCy + OCR peak around `700 MB–1.2 GB` RSS, which will OOM on `512 MB` (Render Free) or `500 MB` (Railway Free).
2. **DB expiry:** Render Free Postgres is **deleted after 30 days** (+14-day grace). **Neon Free Postgres** (`1 GB`, auto-wake) has **no expiry**.
3. **Ephemeral disk:** Free container disks wipe on restart/sleep, so PDFs must live in persistent S3-compatible storage (**Cloudflare R2 Free**, `10 GB`, `$0` egress).
And **Docker** is required to ship `tesseract-ocr` system binaries cleanly.

### Q21. What hasn't been executed yet on this machine, and how do you talk about it honestly?
`Python 3.12`, `PostgreSQL`, and `Tesseract OCR` were not installed on the development PC during Phases 0–15. So I explicitly report what **was** run (`30/30` Vitest tests, Vite `367ms` build, `0` npm vulnerabilities, responsive browser QA at `360px`/`768px`/`1440px`, `48` live HTTP `200` doc links, static scans) and what is **NOT RUN** (all `73` backend Pytest cases, `alembic upgrade head`, `python -m app.ai.evaluation` precision/recall numbers, `pip-audit`, live `p50`/`p95` latencies, and the live register-to-report E2E recording). Never claiming unrun checks passed is core engineering discipline.
