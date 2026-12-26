# Error-Handling & Resilience Design (Phase 1)

Every failure should be predictable for the frontend, actionable for the user, safe for privacy, and easy to debug for developers.

---

## 1. Unified Error Envelope

FastAPI global exception handlers convert *all* errors (domain exceptions, validation errors, HTTP errors, DB errors, unexpected crashes) into one consistent JSON structure:

```json
{
  "error": {
    "code": "FILE_TOO_LARGE",
    "message": "Uploaded PDF exceeds the 5 MB limit.",
    "details": [
      {"field": "file", "reason": "Maximum allowed size is 5242880 bytes."}
    ],
    "request_id": "req_01J9EXAMPLE",
    "timestamp": "2026-12-26T09:12:00Z"
  }
}
```

- `code`: stable uppercase machine identifier used by the frontend and tests.
- `message`: plain-English, user-safe text (never raw SQL, stack traces, secrets, or resume excerpts).
- `details`: optional array of field-level items (mainly for `422` validation).
- `request_id`: matches `X-Request-ID` header so server logs can be traced without exposing internals.

---

## 2. Error Code Catalog

| HTTP | Code | When It Happens | Safe User Message | Monochrome UI Display |
| --- | --- | --- | --- | --- |
| `400` | `EMPTY_FILE` | Zero-byte upload | "The uploaded file is empty." | X-circle icon + `Error` label + thick solid border |
| `401` | `UNAUTHENTICATED` | Missing/malformed Bearer token | "Please sign in to continue." | Redirect to `/login` + info banner |
| `401` | `TOKEN_EXPIRED` | Access JWT expired | Silent refresh attempted first | None if refresh succeeds; else redirect |
| `401` | `INVALID_CREDENTIALS` | Wrong email or password | "Email or password is incorrect." | Alert icon + inline error text under form |
| `401` | `REFRESH_INVALID` / `REFRESH_EXPIRED` / `REFRESH_MISSING` | Refresh cookie missing/revoked/expired | "Your session has expired. Please sign in again." | Redirect to `/login` + banner |
| `403` | `FORBIDDEN` | Non-admin hits `/admin/*` or edits sample JD | "You don't have permission to perform this action." | Lock icon + `Restricted` card state |
| `403` | `ACCOUNT_DISABLED` | `users.is_active == false` | "This account is currently disabled." | Alert icon + contact message |
| `403` | `INVALID_ORIGIN` | Cookie refresh from disallowed `Origin` | "Request origin is not permitted." | Generic session error |
| `404` | `RESOURCE_NOT_FOUND` | Missing ID or ID owned by another user | "The requested item could not be found." | Search/slash icon + empty state card + back pill button |
| `409` | `EMAIL_ALREADY_EXISTS` | Duplicate register email | "An account with this email already exists." | Alert icon + inline field message |
| `409` | `RESUME_NOT_READY` | Matching/skill-editing before `completed` | "Resume processing is not finished yet." | Clock/alert icon + status label + `Check Status` / `Reprocess` |
| `409` | `RESUME_PROCESSING_IN_PROGRESS` | Reprocess while already processing | "This resume is already being processed." | Spinner + `Processing` label |
| `409` | `SKILL_ALREADY_EXISTS` / `SKILL_IN_USE` | Admin taxonomy conflict | "Skill already exists / is referenced by existing records." | Alert icon + inline error |
| `413` | `FILE_TOO_LARGE` | PDF > `MAX_UPLOAD_SIZE_MB` | "Uploaded PDF exceeds the maximum allowed size." | Alert icon + inline hint with exact MB limit |
| `415` | `UNSUPPORTED_MEDIA_TYPE` | Bad MIME or missing `%PDF-` magic bytes | "Only valid PDF files are accepted." | X-circle icon + inline hint |
| `422` | `VALIDATION_ERROR` | Pydantic input/query validation failed | "Please review the highlighted fields." | Field-level icon + error text (dashed/thick border) |
| `429` | `RATE_LIMITED` | Exceeded auth/upload rate limit | "Too many requests. Please wait and try again." | Clock icon + `Retry-After` seconds text |
| `500` | `STORAGE_ERROR` | Storage write/read/delete failure | "Could not store or retrieve the file right now." | X-circle icon + retry action |
| `500` | `INTERNAL_ERROR` | Unexpected unhandled exception | "Something went wrong. Reference ID: `<request_id>`." | X-circle icon + copyable request ID |
| `503` | `SERVICE_UNAVAILABLE` | PostgreSQL unreachable on readiness | "Service temporarily unavailable." | Alert triangle + `Offline` banner |
| `503` | `MODEL_UNAVAILABLE` | Embedding model failed to load | "Matching model is temporarily unavailable." | Alert triangle + retry hint (never fake score!) |

---

## 3. Asynchronous Resume Processing Error Codes (`resumes.error_code`)

Because extraction runs after `202 Accepted`, per-resume failures are recorded on `resumes.status`, `resumes.error_code`, and `resumes.error_message` (always redacted/safe):

- `OCR_UNAVAILABLE` -> status `needs_ocr` ("This PDF appears scanned, and Tesseract OCR is not installed on the server.")
- `OCR_FAILED` -> status `failed` ("OCR could not extract readable text from this document.")
- `PDF_ENCRYPTED` -> status `failed` ("Password-protected PDFs are not supported. Upload an unlocked PDF.")
- `PDF_UNREADABLE` -> status `failed` ("The PDF file appears corrupted or unreadable.")
- `NO_TEXT_EXTRACTED` -> status `needs_ocr` ("No readable text was found in this PDF.")
- `EXTRACTION_TIMEOUT` -> status `failed` ("Processing timed out. Please retry with a smaller PDF.")

---

## 4. Layer-by-Layer Error Flow

1. **`app/ai/` (pure NLP/ML):** Raises typed domain errors (`PdfEncryptedError`, `OcrUnavailableError`, `ModelLoadError`). Never swallows exceptions to return fake scores or empty fake results.
2. **`app/services/`:** Translates AI/storage/DB conflicts into domain exceptions (`ResourceNotFoundError`, `ConflictError`, `StorageError`). Performs transaction rollbacks and deletes orphaned storage files if the DB insert fails right after a file write!
3. **`app/core/errors.py`:** Registers FastAPI exception handlers for:
   - Custom `AppError` subclasses
   - `RequestValidationError` (`422` mapped to `{field, reason}`)
   - `StarletteHTTPException` (mapped to envelope)
   - SQLAlchemy `IntegrityError` / `OperationalError` (mapped without leaking SQL text)
   - Catch-all `Exception` (`500 INTERNAL_ERROR`, logs stack trace server-side only with `request_id`)
4. **Frontend `src/api/client.js` (Axios interceptor):**
   - Normalizes network timeouts / offline errors to `{ code: "NETWORK_ERROR", message: "Cannot reach the server..." }`.
   - On `401 TOKEN_EXPIRED`: runs **single-flight** `POST /auth/refresh` (queued concurrent requests wait on one promise), retries original request once, or logs out cleanly if refresh fails.
   - Surfaces `403`, `404`, `422`, `429` (`Retry-After`), and `5xx` (with `request_id`) cleanly to UI state.
5. **Frontend `ErrorBoundary`:** Catches unexpected React render errors and shows a calm monochrome fallback card with a `Reload` pill button instead of a blank screen.

---

## 5. Logging & Privacy Rules (Rule 9)

- **Log fields allowed:** `timestamp`, `level`, `request_id`, `method`, `path`, `status_code`, `duration_ms`, `user_id` (UUID only), `error_code`, safe exception type/trace (server logs only).
- **Log fields STRICTLY FORBIDDEN:** `Authorization` header, `Cookie` header, `password` / `password_hash`, `JWT` / refresh tokens, `DATABASE_URL`, `extracted_text` / raw resume contents, contact email/phone extracted from resumes, or raw PDF bytes.
- Add a log-redaction filter in `app/core/logging.py` during Phase 2 implementation and cover it with a Pytest unit test.

---

## 6. Monochrome Accessibility Rule

Because DraftIQ uses **no accent colors**, every error, warning, info, and success state **must** combine:
- Explicit icon (`XCircle`, `AlertTriangle`, `Info`, `CheckCircle`)
- Plain text label (`Failed`, `Needs OCR`, `Completed`, `Matched`, `Missing`)
- Distinct border/line style (`solid` thick border for error, `dashed` for warning/missing, thin `solid` for normal/neutral)
- Optional screen-reader announcement (`role="alert"` for errors, `aria-live="polite"` for async status updates)
