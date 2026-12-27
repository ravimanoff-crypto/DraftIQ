# DraftIQ — Option A Deployment Runbook (`$0/mo` Stack)

> **Honesty notice:** Deployment configs are prepared and statically checked in Git, **but DraftIQ is NOT deployed yet.** `docker`, `python`, `vercel`, and `hf` CLIs are not installed on this local machine, and cloud accounts/secrets belong strictly to you. Complete Steps 1–5 below, then run Step 6 against your **live URL** before considering deployment complete.

---

## Architecture Overview (Option A — `$0/mo`)

| Layer | Service | Key Limits / Config |
| --- | --- | --- |
| **Frontend** | Vercel Hobby | HTTPS SPA + `/api/v1/*` proxy rewrite (keeps refresh cookie first-party `SameSite=Lax; Secure; HttpOnly`) |
| **Backend API + ML + OCR** | Hugging Face Spaces (**CPU Basic**, Docker SDK) | `16 GB` RAM, `2 vCPU`, non-root `UID 1000`, port `7860`, `--workers 1` (single-process `InMemoryRateLimiter` + single ML model copy), ~30–60s cold start after idle |
| **PostgreSQL** | Neon Free | `1 GB`/project, **no expiry**, `sslmode=require`, auto-wakes on connect |
| **Persistent PDF Storage** | Cloudflare R2 Free | `10 GB`/mo, `1M` writes / `10M` reads, `$0` egress, `STORAGE_BACKEND=s3` |
| **Error Monitoring (Optional)** | Sentry Developer Free | `5,000` errors/mo, `send_default_pii=False`, header/body/JWT scrubbing |

---

## Step 1: Create Neon PostgreSQL (Free)
1. Create a project on Neon (`postgresql://...` — choose a region close to your HF Space).
2. Copy the **pooled or direct** connection string and switch the SQLAlchemy scheme to `postgresql+psycopg://` with `?sslmode=require`:
   ```text
   postgresql+psycopg://USER:PASSWORD@HOST/DBNAME?sslmode=require
   ```
3. Store it securely for Step 3 (`DATABASE_URL`). Never commit it.

---

## Step 2: Create Cloudflare R2 Persistent Bucket (Free)
1. In Cloudflare Dashboard → **R2 Object Storage**, create a **private** bucket (e.g., `draftiq-resumes-prod`). Do **not** enable public access.
2. Create an **R2 API Token** scoped strictly to `Object Read & Write` on that bucket.
3. Save:
   - `S3_BUCKET=draftiq-resumes-prod`
   - `S3_ENDPOINT_URL=https://<CLOUDFLARE_ACCOUNT_ID>.r2.cloudflarestorage.com`
   - `S3_REGION=auto`
   - `S3_ACCESS_KEY_ID=<key_id>`
   - `S3_SECRET_ACCESS_KEY=<secret_key>`

---

## Step 3: Deploy Backend to Hugging Face Spaces (Docker SDK)
1. Create a new **Docker** Space (Hardware: **CPU Basic**, Visibility: public or private depending on your preference; private is safer for personal apps — verify whether your Vercel proxy can reach a private Space, or keep a public API Space with strict Auth/CORS/Rate-Limits and zero public data!).
   - *Important:* If your free HF account restricts Docker Spaces, switch **only** the backend to **Railway Hobby** (`$5/mo` + usage) using the exact same `backend/Dockerfile` (`PORT` is already respected).
2. Push the contents of `backend/` + copy `deploy/hf-space-README.md` as `README.md` at the root of the Space repo.
3. In **Space Settings → Variables and secrets**, set:

| Name | Type | Value |
| --- | --- | --- |
| `APP_ENV` | Variable | `production` |
| `LOG_LEVEL` | Variable | `INFO` |
| `PORT` | Variable | `7860` |
| `DATABASE_URL` | **Secret** | Neon URL (`postgresql+psycopg://...?sslmode=require`) |
| `JWT_SECRET_KEY` | **Secret** | 48-byte random string (`python -c "import secrets; print(secrets.token_urlsafe(48))"`) |
| `JWT_ALGORITHM` | Variable | `HS256` |
| `JWT_ACCESS_TOKEN_EXPIRE_MINUTES` | Variable | `15` |
| `REFRESH_TOKEN_EXPIRE_DAYS` | Variable | `7` |
| `COOKIE_SECURE` | Variable | `true` |
| `COOKIE_SAMESITE` | Variable | `lax` *(use `none` + `COOKIE_PARTITIONED=true` only if skipping the Vercel proxy)* |
| `REQUIRE_CSRF_HEADER_FOR_COOKIE_AUTH` | Variable | `true` |
| `CORS_ORIGINS` | Variable | `https://YOUR-VERCEL-APP.vercel.app` *(no trailing slash, never `*`)* |
| `STORAGE_BACKEND` | Variable | `s3` |
| `S3_BUCKET` | Variable | `draftiq-resumes-prod` |
| `S3_ENDPOINT_URL` | Variable | `https://<ACCOUNT_ID>.r2.cloudflarestorage.com` |
| `S3_REGION` | Variable | `auto` |
| `S3_ACCESS_KEY_ID` | **Secret** | R2 Access Key ID |
| `S3_SECRET_ACCESS_KEY` | **Secret** | R2 Secret Access Key |
| `MAX_UPLOAD_SIZE_MB` | Variable | `5` |
| `MAX_PDF_PAGES` | Variable | `15` |
| `ALLOW_TFIDF_ONLY_FALLBACK` | Variable | `false` |
| `LLM_EXPLANATION_ENABLED` | Variable | `false` |
| `SENTRY_DSN` | **Secret** *(optional)* | Sentry DSN (leave blank to keep monitoring disabled) |
| `SENTRY_TRACES_SAMPLE_RATE` | Variable | `0.0` |

4. Build runs `Dockerfile` (installs `tesseract-ocr`, CPU PyTorch, pinned `requirements.txt` including `boto3==1.45.8` and `sentry-sdk[fastapi]==3.1.0`, `en_core_web_sm`, and pre-caches `all-MiniLM-L6-v2` under `/home/user/.cache/huggingface`).
5. On startup, `start.sh` automatically runs **`alembic upgrade head`** and starts `uvicorn` on `0.0.0.0:7860` with `--proxy-headers`.

---

## Step 4: Deploy Frontend to Vercel Hobby
1. Edit [frontend/vercel.json](../frontend/vercel.json) and replace `REPLACE_WITH_YOUR_HF_SPACE_HOST.hf.space` with your real Space host (e.g., `youruser-draftiq-api.hf.space`).
2. Import the Git repo in Vercel with **Root Directory = `frontend`**, Framework = `Vite`.
3. Set Vercel environment variable:
   - `VITE_API_BASE_URL=/api/v1` *(recommended — routes through `vercel.json` proxy so cookies stay first-party `SameSite=Lax; Secure; HttpOnly`!)*
4. Deploy and confirm your HTTPS URL (`https://YOUR-VERCEL-APP.vercel.app`), then ensure `CORS_ORIGINS` on Hugging Face matches it exactly.

---

## Step 5: Scheduled Retention Cleanup (Optional)
Invoke the admin-only endpoint periodically (e.g., weekly GitHub Actions cron or manual admin call):
```text
POST https://YOUR-VERCEL-APP.vercel.app/api/v1/auth/admin/retention/cleanup
Authorization: Bearer <ADMIN_ACCESS_TOKEN>
```
Or run `python -m app.services.retention_service` inside the container.

---

## Step 6: Live URL Verification Checklist (Do NOT claim deploy succeeded until ALL pass)
```powershell
# Replace with your actual deployed URL:
$BASE = "https://YOUR-VERCEL-APP.vercel.app"

# 1. Liveness & readiness (verify database="ok" and ocr_binary="available")
Invoke-RestMethod "$BASE/api/v1/health"
Invoke-RestMethod "$BASE/api/v1/health/ready"

# 2. Confirm HTTPS + security headers
(Invoke-WebRequest "$BASE/" -Method Head).Headers
```
Then run one real end-to-end check in a browser on `$BASE`:
1. Register a test account → verify `Set-Cookie: draftiq_refresh=...; HttpOnly; Secure; SameSite=Lax`.
2. Reload page → confirm silent `/auth/refresh` keeps you signed in.
3. Upload a digital PDF and a scanned PDF → verify both extract (`pymupdf` / `tesseract_ocr`).
4. Confirm PDF file persists in **Cloudflare R2** after restarting the HF Space.
5. Parse/review/save a job description → run match → inspect breakdown, `data_coverage`, skill gaps, verified doc links, and Markdown/JSON export.
6. Confirm CORS blocks an unauthorized origin and `DELETE /api/v1/auth/me` removes both the user rows and the PDF from R2.
7. Trigger a deliberate test error (if Sentry DSN is set) and verify **no** auth headers, cookies, or resume text appear in Sentry.

---

## Rollback Plan
- **Frontend:** In Vercel → **Deployments**, click **Promote to Production** on the previous working deployment.
- **Backend:** Revert the HF Space Git commit and rebuild; if a migration must roll back, run `alembic downgrade -1` only after verifying Neon branch backup/restore point.
- **Database:** Neon Free supports branching/restore snapshots — test risky migrations on a Neon branch before applying to `main`.
