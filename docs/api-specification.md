# REST API Specification (Phase 1)

- **Base URL:** `/api/v1` (local dev: `http://localhost:8000/api/v1`)
- **Format:** JSON (`application/json`) unless noted (`multipart/form-data` for PDF upload, binary PDF stream for private file download, Markdown/JSON for match export).
- **Versioning:** Path-prefixed (`/api/v1/...`) so breaking changes can introduce `/api/v2` cleanly.
- **Correlation:** Server accepts or generates `X-Request-ID` and returns it on every response.
- **Sample Data Transparency:** Seeded sample job descriptions include `"is_sample": true`; starter curated learning resources include `"is_sample_catalog": true`.

---

## Global Conventions

### Auth Levels
- `Public` — no token required
- `User` — valid `Authorization: Bearer <access_jwt>`; **strictly owner-scoped** (`resource.user_id == current_user.id`) unless the resource is explicitly shared/sample (`is_sample = true`)
- `Admin` — valid `Authorization: Bearer <access_jwt>` AND `current_user.role == "admin"`

### Standard Pagination Query & Envelope
- Query params: `?page=1&page_size=20` (`page >= 1`, `1 <= page_size <= 100`)
- Response:
```json
{
  "items": [],
  "page": 1,
  "page_size": 20,
  "total": 42,
  "total_pages": 3
}
```

### Standard Error Envelope
All non-2xx responses use one shape (details in [error-handling.md](error-handling.md)):
```json
{
  "error": {
    "code": "RESOURCE_NOT_FOUND",
    "message": "The requested resume could not be found.",
    "details": [],
    "request_id": "req_01J9EXAMPLE",
    "timestamp": "2026-12-26T09:00:00Z"
  }
}
```

---

## 1. System & Health

| Endpoint | Auth | Request | Success Response | Errors |
| --- | --- | --- | --- | --- |
| `GET /health` | Public | None | `200` `{"status":"ok","service":"draftiq-api","version":"0.1.0"}` | `500` `INTERNAL_ERROR` |
| `GET /health/ready` | Public | None | `200` `{"status":"ready","checks":{"database":"ok","ocr_binary":"available\|missing","embedding_model":"lazy\|loaded"}}` | `503` `SERVICE_UNAVAILABLE` (DB unreachable) |

*Privacy note:* Health endpoints never expose DB URLs, filesystem paths, env vars, or stack traces.

---

## 2. Authentication & User Profile

Refresh token cookie name: `draftiq_refresh` (`HttpOnly`, `Path=/api/v1/auth`, `Secure` in HTTPS prod, `SameSite=Lax` in dev/same-site proxy or `SameSite=None; Secure` + Origin check in cross-origin prod).

### `POST /auth/register`
- **Auth:** Public (rate-limited, e.g. 5 req/min/IP)
- **Request:**
```json
{
  "email": "alex@example.com",
  "full_name": "Alex Rivera",
  "password": "StrongPassword!123"
}
```
- **Response (`201 Created`):** sets `draftiq_refresh` cookie + returns:
```json
{
  "access_token": "<short-lived-jwt>",
  "token_type": "bearer",
  "expires_in_seconds": 900,
  "user": {
    "id": "uuid",
    "email": "alex@example.com",
    "full_name": "Alex Rivera",
    "role": "user",
    "preferred_theme": "light",
    "created_at": "2026-12-26T09:00:00Z"
  }
}
```
- **Errors:** `409 EMAIL_ALREADY_EXISTS`, `422 VALIDATION_ERROR` (weak password / invalid email), `429 RATE_LIMITED`

### `POST /auth/login`
- **Auth:** Public (rate-limited, e.g. 10 req/min/IP)
- **Request:** `{"email":"alex@example.com","password":"StrongPassword!123"}`
- **Response (`200 OK`):** same payload as register + sets `draftiq_refresh` cookie.
- **Errors:** `401 INVALID_CREDENTIALS` (identical message for wrong email vs. wrong password), `403 ACCOUNT_DISABLED`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`

### `POST /auth/refresh`
- **Auth:** `draftiq_refresh` `httpOnly` cookie (+ `Origin` validation in production)
- **Request:** empty body
- **Response (`200 OK`):** rotates refresh cookie + returns new `access_token` and `expires_in_seconds`.
- **Errors:** `401 REFRESH_MISSING`, `401 REFRESH_INVALID`, `401 REFRESH_EXPIRED`, `403 INVALID_ORIGIN`

### `POST /auth/logout`
- **Auth:** `draftiq_refresh` cookie (or valid access token)
- **Request:** empty body
- **Response (`204 No Content`):** revokes session in `refresh_sessions` and clears `draftiq_refresh` cookie.
- **Errors:** `204` is idempotent even if cookie is already absent/expired.

### `GET /auth/me`
- **Auth:** User
- **Response (`200 OK`):** user profile object (no `password_hash`).
- **Errors:** `401 UNAUTHENTICATED`, `401 TOKEN_EXPIRED`

### `PATCH /auth/me`
- **Auth:** User
- **Request:** `{"full_name":"Alex R.","preferred_theme":"dark"}` (partial; `role` and `email` not editable here)
- **Response (`200 OK`):** updated user profile.
- **Errors:** `401 UNAUTHENTICATED`, `422 VALIDATION_ERROR`

---

## 3. Resumes (Upload, Extraction, Private File, Skill Edits)

### `POST /resumes`
- **Auth:** User (rate-limited)
- **Request:** `multipart/form-data` with field `file` (PDF only, `<= MAX_UPLOAD_SIZE_MB`, magic bytes `%PDF-`)
- **Response (`202 Accepted`):**
```json
{
  "id": "uuid",
  "original_filename": "resume.pdf",
  "file_size_bytes": 184320,
  "mime_type": "application/pdf",
  "status": "uploaded",
  "extraction_method": null,
  "page_count": null,
  "error_code": null,
  "created_at": "2026-12-26T09:05:00Z"
}
```
- **Errors:** `400 EMPTY_FILE`, `401 UNAUTHENTICATED`, `413 FILE_TOO_LARGE`, `415 UNSUPPORTED_MEDIA_TYPE` (fails MIME or `%PDF-` magic-byte check), `429 RATE_LIMITED`, `500 STORAGE_ERROR`

### `GET /resumes`
- **Auth:** User
- **Query:** `?page=1&page_size=20&status=completed`
- **Response (`200 OK`):** paginated list of current user's resume summaries (never includes `extracted_text`).
- **Errors:** `401 UNAUTHENTICATED`, `422 VALIDATION_ERROR`

### `GET /resumes/{resume_id}`
- **Auth:** User (owner only)
- **Response (`200 OK`):**
```json
{
  "id": "uuid",
  "original_filename": "resume.pdf",
  "file_size_bytes": 184320,
  "status": "completed",
  "extraction_method": "pymupdf",
  "page_count": 2,
  "error_code": null,
  "error_message": null,
  "analysis": {
    "candidate_name": "Alex Rivera",
    "contact_email": "alex@example.com",
    "contact_phone": null,
    "experience_years": 2.5,
    "sections": {"summary": "...", "experience": [], "education": [], "projects": []},
    "parser_version": "1.0.0"
  },
  "skills": [
    {"skill_id": "uuid", "slug": "python", "name": "Python", "category": "programming", "source": "taxonomy_match", "confidence": 0.95}
  ],
  "created_at": "2026-12-26T09:05:00Z",
  "updated_at": "2026-12-26T09:05:03Z"
}
```
- **Errors:** `401 UNAUTHENTICATED`, `404 RESOURCE_NOT_FOUND` (returns `404` for non-owned IDs too to prevent enumeration)

### `POST /resumes/{resume_id}/reprocess`
- **Auth:** User (owner only)
- **Request:** `{"force_ocr": false}` (optional)
- **Response (`202 Accepted`):** updated resume metadata with `status: "uploaded"` / `"processing"`.
- **Errors:** `401 UNAUTHENTICATED`, `404 RESOURCE_NOT_FOUND`, `409 RESUME_PROCESSING_IN_PROGRESS`

### `PATCH /resumes/{resume_id}/skills`
- **Auth:** User (owner only) — lets users fix missed/false-positive extracted skills
- **Request:**
```json
{
  "add_skill_ids": ["uuid-1"],
  "remove_skill_ids": ["uuid-2"]
}
```
- **Response (`200 OK`):** updated `skills` list (`source: "manual_edit"`, `confidence: 1.0`).
- **Errors:** `401 UNAUTHENTICATED`, `404 RESOURCE_NOT_FOUND`, `409 RESUME_NOT_READY`, `422 VALIDATION_ERROR`

### `GET /resumes/{resume_id}/file`
- **Auth:** User (owner only)
- **Response (`200 OK`):** `application/pdf` stream with `Content-Disposition: attachment; filename="resume.pdf"` and `X-Content-Type-Options: nosniff`. Never served from a public static URL.
- **Errors:** `401 UNAUTHENTICATED`, `404 RESOURCE_NOT_FOUND`, `500 STORAGE_ERROR`

### `DELETE /resumes/{resume_id}`
- **Auth:** User (owner only)
- **Response (`204 No Content`):** deletes DB row (cascades analysis, skills, matches) and removes file from storage.
- **Errors:** `401 UNAUTHENTICATED`, `404 RESOURCE_NOT_FOUND`

---

## 4. Skills Taxonomy (Shared Read)

| Endpoint | Auth | Request | Success Response | Errors |
| --- | --- | --- | --- | --- |
| `GET /skills` | User | `?q=py&category=programming&page=1&page_size=50` | `200` paginated list of `{id, slug, name, category, aliases, is_sample_seed}` | `401`, `422` |

---

## 5. Job Descriptions

### `POST /jobs`
- **Auth:** User
- **Request:**
```json
{
  "title": "Junior Python Backend Engineer",
  "company": "Example Corp",
  "location": "Remote",
  "experience_level": "entry",
  "raw_description": "We need Python, FastAPI, PostgreSQL, Docker, and Pytest..."
}
```
- **Response (`201 Created`):** job record with `is_sample: false` and auto-extracted `skills` (`required` vs `preferred`, editable).
- **Errors:** `401 UNAUTHENTICATED`, `422 VALIDATION_ERROR` (description too short/long)

### `GET /jobs`
- **Auth:** User
- **Query:** `?include_samples=true&q=backend&page=1&page_size=20`
- **Response (`200 OK`):** paginated jobs owned by user plus optional sample templates (`is_sample: true`).
- **Errors:** `401 UNAUTHENTICATED`, `422 VALIDATION_ERROR`

### `GET /jobs/{job_id}`
- **Auth:** User (owner OR `is_sample == true`)
- **Response (`200 OK`):** full job detail + `skills` (`requirement_type`, `weight`) + `is_sample`.
- **Errors:** `401 UNAUTHENTICATED`, `404 RESOURCE_NOT_FOUND`

### `PATCH /jobs/{job_id}`
- **Auth:** User (owner only; sample templates require Admin via `/jobs/{id}` only if owner or admin)
- **Request:** partial fields (`title`, `company`, `location`, `experience_level`, `raw_description`, optional `skills` overrides)
- **Response (`200 OK`):** updated job + refreshed `skills` if `raw_description` changed.
- **Errors:** `401 UNAUTHENTICATED`, `403 FORBIDDEN` (attempting to edit read-only sample template), `404 RESOURCE_NOT_FOUND`, `422 VALIDATION_ERROR`

### `DELETE /jobs/{job_id}`
- **Auth:** User (owner only) or Admin (for sample template)
- **Response (`204 No Content`)**
- **Errors:** `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `404 RESOURCE_NOT_FOUND`

---

## 6. Job Matching & Explainable Score

### `POST /matches`
- **Auth:** User (must own `resume_id`, and own `job_id` or `job.is_sample == true`)
- **Request:** `{"resume_id":"uuid","job_id":"uuid"}`
- **Response (`201 Created`):**
```json
{
  "id": "uuid",
  "resume_id": "uuid",
  "job_id": "uuid",
  "overall_score": 74.5,
  "scores": {
    "skill_coverage": 70.0,
    "tfidf_similarity": 68.2,
    "semantic_similarity": 83.4,
    "experience_fit": 80.0
  },
  "weights": {
    "skill_coverage": 0.45,
    "tfidf_similarity": 0.20,
    "semantic_similarity": 0.25,
    "experience_fit": 0.10
  },
  "explanation": {
    "summary": "Strong semantic alignment; missing Docker and Alembic experience.",
    "top_matching_terms": ["python", "fastapi", "postgresql", "rest api"],
    "scoring_version": "1.0.0",
    "model_name": "sentence-transformers/all-MiniLM-L6-v2"
  },
  "skill_gaps": [
    {"skill_id": "uuid", "slug": "python", "name": "Python", "status": "matched", "priority_score": 0, "rationale": "Found in resume skills and required by job."},
    {"skill_id": "uuid", "slug": "docker", "name": "Docker", "status": "missing_required", "priority_score": 90, "rationale": "Marked required in job description; absent from resume."}
  ],
  "created_at": "2026-12-26T09:10:00Z"
}
```
- **Errors:** `401 UNAUTHENTICATED`, `404 RESOURCE_NOT_FOUND`, `409 RESUME_NOT_READY`, `503 MODEL_UNAVAILABLE` (embedding model failed to load; explicit error, never fake score!)

### `GET /matches`
- **Auth:** User
- **Query:** `?resume_id=uuid&job_id=uuid&page=1&page_size=20`
- **Response (`200 OK`):** paginated match summaries (score + job title + resume filename + timestamp).
- **Errors:** `401 UNAUTHENTICATED`, `422 VALIDATION_ERROR`

### `GET /matches/{match_id}`
- **Auth:** User (owner only)
- **Response (`200 OK`):** full match detail payload (same structure as `POST /matches`).
- **Errors:** `401 UNAUTHENTICATED`, `404 RESOURCE_NOT_FOUND`

### `GET /matches/{match_id}/export`
- **Auth:** User (owner only)
- **Query:** `?format=md` (`md` or `json`)
- **Response (`200 OK`):** downloadable Markdown or JSON summary report (`Content-Disposition: attachment`).
- **Errors:** `401 UNAUTHENTICATED`, `404 RESOURCE_NOT_FOUND`, `422 VALIDATION_ERROR`

### `DELETE /matches/{match_id}`
- **Auth:** User (owner only)
- **Response (`204 No Content`)**
- **Errors:** `401 UNAUTHENTICATED`, `404 RESOURCE_NOT_FOUND`

---

## 7. Skill Gaps & Learning Paths

### `GET /matches/{match_id}/learning-path`
- **Auth:** User (owner only)
- **Response (`200 OK`):**
```json
{
  "match_id": "uuid",
  "is_sample_catalog": true,
  "items": [
    {
      "skill": {"id": "uuid", "slug": "docker", "name": "Docker", "category": "cloud_devops"},
      "gap_status": "missing_required",
      "priority_score": 90,
      "rationale": "Marked required in job description; absent from resume.",
      "resources": [
        {
          "id": "uuid",
          "title": "Docker Get Started Guide",
          "provider": "Docker Docs",
          "url": "https://docs.docker.com/get-started/",
          "resource_type": "docs",
          "difficulty": "beginner",
          "estimated_hours": 4,
          "is_sample_catalog": true
        }
      ]
    }
  ]
}
```
- **Errors:** `401 UNAUTHENTICATED`, `404 RESOURCE_NOT_FOUND`

### `GET /learning-resources`
- **Auth:** User
- **Query:** `?skill_slug=docker&difficulty=beginner&resource_type=docs&page=1&page_size=20`
- **Response (`200 OK`):** paginated learning resources (each includes `is_sample_catalog`).
- **Errors:** `401 UNAUTHENTICATED`, `422 VALIDATION_ERROR`

---

## 8. Admin Endpoints (`role == "admin"` only)

All return `401 UNAUTHENTICATED` if unauthenticated and `403 FORBIDDEN` if authenticated as `"user"`.

| Endpoint | Request | Success Response | Errors |
| --- | --- | --- | --- |
| `POST /admin/skills` | `{slug, name, category, aliases}` | `201` skill | `409 SKILL_ALREADY_EXISTS`, `422` |
| `PATCH /admin/skills/{skill_id}` | partial skill fields | `200` skill | `404`, `422` |
| `DELETE /admin/skills/{skill_id}` | none | `204` | `404`, `409 SKILL_IN_USE` |
| `POST /admin/learning-resources` | `{skill_id, title, provider, url, resource_type, difficulty, estimated_hours, is_sample_catalog}` | `201` resource | `404`, `422` |
| `PATCH /admin/learning-resources/{resource_id}` | partial fields | `200` resource | `404`, `422` |
| `DELETE /admin/learning-resources/{resource_id}` | none | `204` | `404` |
| `GET /admin/users` | `?page=1&page_size=20` | `200` paginated user summaries (NO `password_hash`, NO resume text) | `422` |
| `GET /admin/audit-logs` | `?action=&status_code=&page=1&page_size=50` | `200` paginated metadata-only logs | `422` |
| `GET /admin/system-status` | none | `200` `{ocr_available, embedding_model, counts: {users, resumes, jobs, matches}}` | `500` |
