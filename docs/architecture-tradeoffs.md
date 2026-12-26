# Architectural Trade-Offs (Phase 1)

Three design decisions have long-term security, cost, and reliability consequences: **file storage**, **background processing**, and **token storage**. This document compares realistic options in plain language and records the decision for DraftIQ (MVP through Production).

---

## 1. File Storage (Uploaded PDF Resumes)

| Option | Pros | Cons / Risks | Best Fit |
| --- | --- | --- | --- |
| **A. Local Private Disk (`backend/storage/`)** | Zero cost, zero external setup, trivial to read in PyMuPDF/Tesseract, gitignored. | **Ephemeral on Render/Railway** (files vanish on redeploy/restart unless a paid persistent disk is attached); does not scale past 1 server instance; requires careful path-traversal checks. | **Local dev & single-node tests** |
| **B. PostgreSQL `BYTEA` column** | Atomic backups and transactions (file + row stay in sync); survives container restarts; no extra vendor. | Bloats DB size, WAL logs, and backups; slower streaming; expensive managed PostgreSQL storage per GB; awkward memory spikes on large PDFs. | Small internal prototypes only |
| **C. S3-Compatible Object Storage (Cloudflare R2, AWS S3, Backblaze B2, Supabase Storage)** | Durable across redeploys, cheap storage, works across multiple backend instances, private buckets, optional encryption-at-rest and lifecycle deletion. | Extra credentials/bucket setup, network latency on upload/download, slight code complexity. | **Production deployment** |

### Recommendation for DraftIQ
- Hide file I/O behind one small interface in `app/services/storage_service.py` (`save(key, bytes)`, `read(key)`, `delete(key)`).
- **Local dev:** `LocalStorageBackend` writing to `backend/storage/<uuid>.pdf` (never using the user's filename on disk, verifying resolved path stays inside `UPLOAD_STORAGE_DIR`, never mounted as static files).
- **Production:** `S3StorageBackend` targeting a **private** S3-compatible bucket (e.g., Cloudflare R2 or AWS S3). Downloads always go through authenticated `GET /api/v1/resumes/{id}/file` (or short-lived pre-signed URLs) so another user can never guess a link.
- **Why not `BYTEA`:** Keeps managed PostgreSQL lean and fast on free/starter tiers.

---

## 2. Background Processing (PDF Extraction, OCR & Matching)

| Option | Pros | Cons / Risks | Best Fit |
| --- | --- | --- | --- |
| **A. Synchronous inside HTTP request** | Simplest code, zero queue infrastructure, immediate result, easy to test in Pytest. | Blocks HTTP worker during slow multi-page OCR; risks gateway timeouts (Render/Railway request limits); poor UX while waiting. | Very small native-text PDFs and fast match scoring (`< 1–2s`) |
| **B. FastAPI `BackgroundTasks`** | Built-in, zero extra services or Redis cost, lets `POST /resumes` return `202 Accepted` immediately with status polling. | **In-process only:** if the server restarts/crashes mid-task, the job is lost (`resumes.status` can stay stuck at `processing` until retried); heavy CPU/RAM OCR still shares the API process. | **MVP / low-traffic single-instance deploy** (with timeout + manual `Reprocess` + stale-job sweep) |
| **C. PostgreSQL-Backed Queue (`FOR UPDATE SKIP LOCKED`) + Worker Process** | Durable across restarts, transactional enqueue (row + job commit together), **no Redis needed**, easy retries and visibility. | Extra worker process to run/deploy, minor polling overhead (1–2s), slightly more code than `BackgroundTasks`. | **Best first upgrade for durable production on low budget** |
| **D. Redis + Celery / RQ / Arq** | Battle-tested retries, scheduling, concurrency, monitoring, horizontal worker scaling. | Adds managed Redis cost + extra ops complexity + higher memory baseline (alongside PyTorch/MiniLM on starter tiers). | High-volume multi-worker production |

### Recommendation for DraftIQ
- **Separate extraction behind `app/services/task_runner.py`** (`enqueue_resume_extraction(resume_id)`) so callers do not know which runner executes the work.
- **MVP:** Use **FastAPI `BackgroundTasks`** (with a `SYNC` toggle for deterministic Pytest unit tests!), persisting explicit `resumes.status` transitions (`uploaded -> processing -> completed | needs_ocr | failed`) and supporting `POST /resumes/{id}/reprocess` for recovery.
- **Match scoring (`POST /matches`):** Keep **synchronous** initially because the resume text is already extracted and the cached `all-MiniLM-L6-v2` model runs fast on short documents on CPU. Re-evaluate only if load tests show tail latency exceeding ~3–5 seconds.
- **Production scale-up path:** Swap `task_runner.py` to a **PostgreSQL-backed worker** (separate Render/Railway worker process) first, or **Redis + Arq/RQ** if throughput justifies Redis.
- **Important RAM note:** PyTorch + `sentence-transformers` + `spaCy` easily consumes 500 MB–1.2 GB+ RAM. Loading the embedding model **lazily or once per worker** (never per request!) avoids out-of-memory crashes on small free/starter instances.

---

## 3. Token Storage (Authentication & Session Security)

Two threats matter most:
- **XSS (Cross-Site Scripting):** Malicious JS runs in the browser and reads anything JavaScript can touch (`localStorage`, `sessionStorage`, non-`httpOnly` cookies).
- **CSRF (Cross-Site Request Forgery):** Another website tricks the user's browser into automatically sending cookies to your API.

| Option | XSS Exposure | CSRF Exposure | UX / Multi-Tab / Deploy Notes |
| --- | --- | --- | --- |
| **A. `localStorage`** | **High** — any XSS script can steal token permanently until expiry. | Low (header isn't sent automatically). | Simple; works across tabs and cross-origin effortlessly. |
| **B. `sessionStorage`** | **High** — XSS in that tab can steal it. | Low. | Clears on tab close (annoying logout when opening new tabs). |
| **C. Access + Refresh in `httpOnly` Cookies** | **Low** — JS cannot read either token. | **Medium–High** unless mitigated (`SameSite` + CSRF token / `Origin` check). | Works seamlessly on same-site; needs `SameSite=None; Secure` + CORS credentials when frontend and backend live on different domains. |
| **D. Hybrid: Short-Lived Access JWT in Memory + Rotating Refresh Token in `httpOnly` Cookie** | **Low** — refresh token unreachable by JS; access token expires quickly (`15m`) and never touches Web Storage. | **Low** — access token sent via `Authorization` header (immune to CSRF); only `/auth/refresh` & `/auth/logout` use the cookie, protected by `SameSite` + strict `Origin` check. | Needs silent single-flight refresh on page reload. Best industry balance for SPAs. |

### Recommendation for DraftIQ
- Use **Option D (Hybrid)**:
  - **Access JWT (`15 min`):** Kept **only in React memory** (`AuthContext`), sent as `Authorization: Bearer <token>`. Never persisted to `localStorage` or `sessionStorage`.
  - **Refresh Token (`7 days`, opaque random string):** Sent in an `HttpOnly`, `Path=/api/v1/auth` cookie (`draftiq_refresh`), **SHA-256 hashed** in PostgreSQL `refresh_sessions`, **rotated on every refresh**, and **revoked on logout**.
- **Cross-origin deployment trap (Vercel -> Render/Railway):**
  - Browsers increasingly restrict third-party cookies across different root domains (e.g., `app.vercel.app` -> `api.onrender.com`).
  - **Cleanest fix:** Configure a **Vercel rewrite proxy** (`/api/*` -> Render/Railway backend URL) so requests appear **same-site** to the browser! That lets us keep `SameSite=Lax; Secure; HttpOnly` with zero third-party cookie failures.
  - **Fallback if not proxying:** Use `SameSite=None; Secure; HttpOnly` plus strict `Origin` header allow-listing and `CORS_ORIGINS` (never `*` with credentials).
- **Theme preference (`light`/`dark`):** Not a secret, so storing `preferred_theme` in `localStorage` (plus syncing to `users.preferred_theme` when signed in) is completely safe and prevents light/dark flash on load.

---

## 4. Quick Decision Summary

| Concern | Local Dev (MVP) | Production Target | Swap Boundary |
| --- | --- | --- | --- |
| File storage | Local private disk (`backend/storage/`) | Private S3-compatible bucket (R2 / S3 / B2) | `app/services/storage_service.py` |
| Background jobs | FastAPI `BackgroundTasks` (sync option in tests) | PG-backed worker (or Redis + Arq/RQ at scale) | `app/services/task_runner.py` |
| Auth tokens | Hybrid (15m memory JWT + `httpOnly` refresh cookie) | Same + Vercel `/api/*` same-site proxy (recommended) | `app/core/security.py` + `src/api/client.js` |
