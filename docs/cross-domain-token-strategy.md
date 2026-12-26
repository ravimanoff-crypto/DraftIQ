# Cross-Domain Secure Token Strategy (Phase 4)

When the React frontend is hosted on **Vercel** (`https://draftiq.vercel.app`) and the FastAPI backend is hosted on **Render/Railway** (`https://draftiq-api.onrender.com`), they sit on **different sites** (both `vercel.app` and `onrender.com` are on the Public Suffix List). That breaks naive cookie auth in modern browsers (Safari ITP, Firefox ETP, Chrome third-party cookie controls).

---

## 1. Recommended Primary Architecture: Same-Site Proxy (Best Security + Reliability)

Keep the exact same token mechanics, but route browser API calls through the frontend domain via a **Vercel rewrite** (or share one custom root domain like `app.yourdomain.com` + `api.yourdomain.com`):

```text
Browser -> https://draftiq.vercel.app/api/v1/*
        -> Vercel Edge rewrite -> https://draftiq-api.onrender.com/api/v1/*
```

- **Access Token (JWT, 15 min):** Held **only in React memory** (`AuthContext`), sent as `Authorization: Bearer <token>`. Never written to `localStorage` or `sessionStorage` → minimizes XSS blast radius and is immune to CSRF.
- **Refresh Token (opaque 256-bit random, 7 days):** Stored in an **`HttpOnly; Secure; SameSite=Lax; Path=/api/v1/auth`** cookie.
  - Only the **SHA-256 hash** is stored in PostgreSQL `refresh_sessions`.
  - **Rotated** on every `/auth/refresh` call.
  - **Reuse detection:** If a revoked/already-rotated token is ever replayed, the entire `family_id` is revoked immediately.
- **Why this wins:** Zero third-party cookie blocking in Safari/Firefox/Chrome, simpler CORS, and strong defense against both XSS and CSRF.

---

## 2. True Cross-Domain Fallback (When a Proxy / Custom Domain Isn't Possible)

If the frontend must talk straight to a different root domain over HTTPS:

| Setting | Value | Why |
| --- | --- | --- |
| `COOKIE_SAMESITE` | `none` | Allows cookie on cross-origin `fetch`/Axios with `withCredentials: true` |
| `COOKIE_SECURE` | `true` | Mandatory for `SameSite=None` (HTTPS only) |
| `COOKIE_PARTITIONED` | `true` | Opts into CHIPS (`Partitioned`) where supported to avoid global third-party blocks |
| `CORS_ORIGINS` | Exact allow-list (e.g. `https://draftiq.vercel.app`) | Never `*` when `allow_credentials=True` |
| `REQUIRE_CSRF_HEADER_FOR_COOKIE_AUTH` | `true` | Requires `X-Requested-With: DraftIQ` on `/auth/refresh` & `/auth/logout` |
| `Origin` header check | Enforced in production | Rejects cookie-auth requests from unknown origins (`403 INVALID_ORIGIN`) |

> **Important limitation:** Safari and strict privacy modes may still block unpartitioned cross-site cookies even with `SameSite=None; Secure`. Prefer the Vercel `/api/v1/*` rewrite proxy (or shared root domain) whenever possible.

---

## 3. Why Not `localStorage`?

Storing long-lived JWTs or refresh tokens in `localStorage` avoids cookie setup, **but** any single XSS vulnerability (compromised npm package, injected markup) lets an attacker read and exfiltrate the token permanently until expiry. With DraftIQ's hybrid design, JavaScript **never** sees the refresh token, and the short-lived memory access token dies on refresh or after 15 minutes.

---

## 4. What Phase 4 Already Enforces in Code

- `backend/app/core/security.py` — Argon2id (`pwdlib[argon2]`), 15-min HS256 JWT access tokens, 256-bit opaque refresh tokens, SHA-256 hashing, cookie flags (`HttpOnly`, `Secure`, `SameSite`, optional `Partitioned`), `Origin` validation + `X-Requested-With: DraftIQ` CSRF header check.
- `backend/app/services/auth_service.py` — rotation + `family_id` reuse detection + dummy hash verify on missing email (timing-enumeration guard).
- `backend/app/core/rate_limit.py` — sliding-window rate limits on `/auth/register`, `/auth/login` (per-IP AND per-email), and `/auth/refresh`.
- `backend/app/core/config.py` — fails fast in `production` if `JWT_SECRET_KEY` is weak/default, `COOKIE_SECURE=false`, or `CORS_ORIGINS` contains `*`.
