# DraftIQ — Path 1 Deployment Runbook (Google Cloud Run + Vercel + Neon + R2)

> **Honesty notice:** Deployment configs are prepared and statically validated in Git, **but DraftIQ is NOT deployed yet.** `gcloud`, `docker`, `vercel`, and `python` are not installed locally, and cloud accounts/secrets belong strictly to you. Complete Steps 1–5 below (Cloud Run builds remotely via Cloud Build, so you do **not** need Docker installed locally), then run Step 6 against your **live URL** before saying deployment succeeded.

---

## Architecture Overview (Path 1 — `$0` Light Traffic Free Tier)

| Layer | Service | Key Limits / Config |
| --- | --- | --- |
| **Frontend** | Vercel Hobby | HTTPS SPA + `/api/v1/*` proxy rewrite (keeps refresh cookie first-party `SameSite=Lax; Secure; HttpOnly`); non-commercial use only |
| **Backend API + ML + OCR** | **Google Cloud Run** (`us-central1`) | `2 GiB` RAM, `1 vCPU`, `--min-instances 0 --max-instances 1` (single-process `InMemoryRateLimiter` + single ML model copy), port `8080`, `--cpu-boost` faster cold start; free monthly tier: `2M` req, `180k` vCPU-s, `360k` GiB-s *(billing card required)* |
| **PostgreSQL** | Neon Free | `1 GB`/project, **no expiry**, `sslmode=require`, auto-wakes on connect |
| **Persistent PDF Storage** | Cloudflare R2 Free | `10 GB`/mo, `1M` writes / `10M` reads, `$0` egress, `STORAGE_BACKEND=s3` |
| **Error Monitoring (Optional)** | Sentry Developer Free | `5,000` errors/mo, `send_default_pii=False`, header/body/JWT scrubbing |

---

## Step 1: Set Up Google Cloud Project & Safety Budget Alert
1. Open Google Cloud Console → create a project (e.g., `draftiq-prod`) and link a billing account (card required even to stay inside free tier).
2. **Protect yourself from surprise bills:** Billing → **Budgets & alerts** → create a **`$1` / month** budget with email alerts at `50%`, `90%`, and `100%`.
3. Enable APIs: **Cloud Run API**, **Cloud Build API**, **Artifact Registry API**, and **Secret Manager API**.

---

## Step 2: Create Neon PostgreSQL (Free — No Expiry)
1. Create a Neon project in a US region (e.g., `aws-us-east-1` / `aws-us-east-2` for low latency to Cloud Run `us-central1`).
2. Copy the connection string and change the scheme to `postgresql+psycopg://` with `?sslmode=require`:
   ```text
   postgresql+psycopg://USER:PASSWORD@HOST/DBNAME?sslmode=require
   ```

---

## Step 3: Create Cloudflare R2 Persistent Bucket (Free — `$0` Egress)
1. Cloudflare Dashboard → **R2 Object Storage** → create a **private** bucket (e.g., `draftiq-resumes-prod`). Keep public access **disabled**.
2. Create an **R2 API Token** scoped strictly to `Object Read & Write` on that bucket.
3. Save:
   - `S3_BUCKET=draftiq-resumes-prod`
   - `S3_ENDPOINT_URL=https://<CLOUDFLARE_ACCOUNT_ID>.r2.cloudflarestorage.com`
   - `S3_REGION=auto`
   - `S3_ACCESS_KEY_ID=<key_id>`
   - `S3_SECRET_ACCESS_KEY=<secret_key>`

---

## Step 4: Deploy Backend to Google Cloud Run (Docker)
You can deploy **either** from the Google Cloud Console (connect GitHub repo → **Source folder: `/backend`**, Dockerfile, Region `us-central1`, `2 GiB` RAM, `1 vCPU`, Port `8080`, Min instances `0`, Max instances `1`, Concurrency `8`, Request timeout `120s`, Startup CPU boost **ON**) **or** with `gcloud` CLI (no local Docker required — Cloud Build builds remotely):

1. Store secrets in **Secret Manager** (never commit them or pass raw secrets on shell history):
   - `DRAFTIQ_DATABASE_URL` (Neon URL)
   - `DRAFTIQ_JWT_SECRET_KEY` (48-byte random string)
   - `DRAFTIQ_S3_ACCESS_KEY_ID` (R2 key ID)
   - `DRAFTIQ_S3_SECRET_ACCESS_KEY` (R2 secret)
   - `DRAFTIQ_SENTRY_DSN` *(optional)*
2. Deploy from `p:\DraftIQ`:
   ```powershell
   gcloud run deploy draftiq-api `
     --source backend `
     --region us-central1 `
     --platform managed `
     --allow-unauthenticated `
     --port 8080 `
     --memory 2Gi `
     --cpu 1 `
     --cpu-boost `
     --min-instances 0 `
     --max-instances 1 `
     --concurrency 8 `
     --timeout 120 `
     --set-env-vars "APP_ENV=production,LOG_LEVEL=INFO,JWT_ALGORITHM=HS256,JWT_ACCESS_TOKEN_EXPIRE_MINUTES=15,REFRESH_TOKEN_EXPIRE_DAYS=7,COOKIE_SECURE=true,COOKIE_SAMESITE=lax,REQUIRE_CSRF_HEADER_FOR_COOKIE_AUTH=true,CORS_ORIGINS=https://YOUR-VERCEL-APP.vercel.app,STORAGE_BACKEND=s3,S3_BUCKET=draftiq-resumes-prod,S3_ENDPOINT_URL=https://YOUR_ACCOUNT_ID.r2.cloudflarestorage.com,S3_REGION=auto,MAX_UPLOAD_SIZE_MB=5,MAX_PDF_PAGES=15,ALLOW_TFIDF_ONLY_FALLBACK=false,LLM_EXPLANATION_ENABLED=false,SENTRY_TRACES_SAMPLE_RATE=0.0" `
     --set-secrets "DATABASE_URL=DRAFTIQ_DATABASE_URL:latest,JWT_SECRET_KEY=DRAFTIQ_JWT_SECRET_KEY:latest,S3_ACCESS_KEY_ID=DRAFTIQ_S3_ACCESS_KEY_ID:latest,S3_SECRET_ACCESS_KEY=DRAFTIQ_S3_SECRET_ACCESS_KEY:latest"
   ```
   *(If enabling Sentry, append `,SENTRY_DSN=DRAFTIQ_SENTRY_DSN:latest` to `--set-secrets`.)*
3. On startup, [backend/start.sh](../backend/start.sh) runs **`alembic upgrade head`** and starts `uvicorn` on `0.0.0.0:$PORT` (`--workers 1 --proxy-headers`).
4. Note the returned `https://draftiq-api-XXXXXX-uc.a.run.app` service URL (do **not** commit guesses).
   - *Cloud Run startup probe:* Set HTTP GET `/api/v1/health`, port `8080`, initial delay `10s`, failure threshold `12`, period `10s` (gives first cold start + migrations time to finish).
   - *Note:* If scaling past `--max-instances 1` later, switch `InMemoryRateLimiter` to Redis and move `alembic upgrade head` into a separate Cloud Run Job so replicas never migrate concurrently.

---

## Step 5: Deploy Frontend to Vercel Hobby
1. Replace `REPLACE_WITH_YOUR_CLOUD_RUN_URL.run.app` in [frontend/vercel.json](../frontend/vercel.json) with your real Cloud Run host (`draftiq-api-XXXXXX-uc.a.run.app`).
2. Import the repo in Vercel with **Root Directory = `frontend`**, Framework = `Vite`.
3. Set Vercel environment variable:
   - `VITE_API_BASE_URL=/api/v1` *(routes through `vercel.json` proxy so auth cookies stay first-party `SameSite=Lax; Secure; HttpOnly`!)*
4. Deploy and update `CORS_ORIGINS` on Cloud Run to match your exact `https://YOUR-VERCEL-APP.vercel.app` URL (no trailing slash, never `*`).

---

## Step 6: Scheduled Retention Cleanup (Optional)
Call the admin-only endpoint weekly (e.g., GitHub Actions cron or Cloud Scheduler):
```text
POST https://YOUR-VERCEL-APP.vercel.app/api/v1/auth/admin/retention/cleanup
Authorization: Bearer <ADMIN_ACCESS_TOKEN>
```
Or run `python -m app.services.retention_service` inside a Cloud Run Job.

---

## Step 7: Live URL Verification Checklist (Required Before Claiming Deployment Succeeded)
```powershell
$BASE = "https://YOUR-VERCEL-APP.vercel.app"

# 1. Liveness & readiness (verify database="ok" and ocr_binary="available")
Invoke-RestMethod "$BASE/api/v1/health"
Invoke-RestMethod "$BASE/api/v1/health/ready"

# 2. Confirm HTTPS + security headers
(Invoke-WebRequest "$BASE/" -Method Head).Headers
```
Then verify end-to-end in a browser on `$BASE`:
1. Register a test account → confirm `Set-Cookie: draftiq_refresh=...; HttpOnly; Secure; SameSite=Lax`.
2. Reload page → confirm silent `/auth/refresh` keeps the session signed in.
3. Upload a digital PDF and a scanned PDF → verify `pymupdf` and `tesseract_ocr` both work.
4. Confirm PDF persists in **Cloudflare R2** after deploying a new Cloud Run revision.
5. Parse/review/save a job description → run match → inspect breakdown, `data_coverage`, skill gaps, verified doc links, and Markdown/JSON export.
6. Confirm unauthorized CORS origins are blocked and `DELETE /api/v1/auth/me` removes both the DB rows and the R2 PDF object.
7. Trigger a deliberate test error (if Sentry DSN is set) and confirm **no** auth headers, cookies, or resume text appear in Sentry.

---

## Rollback Plan
- **Frontend:** Vercel → **Deployments** → **Promote to Production** on the previous healthy deploy.
- **Backend:** Cloud Run → **Revisions** → shift `100%` traffic back to the previous healthy revision (instant, zero rebuild).
- **Database:** Neon Free supports branching/restore points — test risky migrations on a Neon branch first.
