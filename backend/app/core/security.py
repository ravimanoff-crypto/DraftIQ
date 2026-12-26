"""Password hashing (Argon2id), JWT access tokens, opaque refresh tokens, and cookie helpers."""

from __future__ import annotations

import hashlib
import secrets
from datetime import datetime, timedelta, timezone
from typing import Any
from uuid import UUID

import jwt
from fastapi import Request, Response
from pwdlib import PasswordHash

from app.core.config import Settings, get_settings
from app.core.errors import AppError

_password_hasher = PasswordHash.recommended()


def hash_password(plain_password: str) -> str:
    return _password_hasher.hash(plain_password)


def verify_password(plain_password: str, password_hash: str) -> bool:
    try:
        return _password_hasher.verify(plain_password, password_hash)
    except Exception:
        return False


def hash_refresh_token(raw_token: str) -> str:
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def generate_refresh_token() -> str:
    # 256-bit cryptographically random URL-safe opaque token.
    return secrets.token_urlsafe(48)


def create_access_token(
    *,
    user_id: UUID,
    role: str,
    settings: Settings | None = None,
) -> tuple[str, int]:
    cfg = settings or get_settings()
    now = datetime.now(timezone.utc)
    expires_delta = timedelta(minutes=cfg.jwt_access_token_expire_minutes)
    payload: dict[str, Any] = {
        "sub": str(user_id),
        "role": role,
        "type": "access",
        "iat": int(now.timestamp()),
        "exp": int((now + expires_delta).timestamp()),
        "jti": secrets.token_hex(12),
    }
    encoded = jwt.encode(payload, cfg.jwt_secret_key, algorithm=cfg.jwt_algorithm)
    return encoded, int(expires_delta.total_seconds())


def decode_access_token(token: str, settings: Settings | None = None) -> dict[str, Any]:
    cfg = settings or get_settings()
    try:
        payload = jwt.decode(
            token,
            cfg.jwt_secret_key,
            algorithms=[cfg.jwt_algorithm],
            options={"require": ["sub", "role", "exp", "type"]},
        )
    except jwt.ExpiredSignatureError as exc:
        raise AppError(
            status_code=401,
            code="TOKEN_EXPIRED",
            message="Access token has expired.",
        ) from exc
    except jwt.InvalidTokenError as exc:
        raise AppError(
            status_code=401,
            code="UNAUTHENTICATED",
            message="Invalid authentication token.",
        ) from exc

    if payload.get("type") != "access":
        raise AppError(
            status_code=401,
            code="UNAUTHENTICATED",
            message="Invalid authentication token type.",
        )
    return payload


def set_refresh_cookie(
    response: Response,
    raw_token: str,
    settings: Settings | None = None,
) -> None:
    cfg = settings or get_settings()
    max_age = cfg.refresh_token_expire_days * 86400
    cookie_path = f"{cfg.api_v1_prefix}/auth"
    response.set_cookie(
        key=cfg.refresh_cookie_name,
        value=raw_token,
        max_age=max_age,
        httponly=True,
        secure=cfg.cookie_secure,
        samesite=cfg.cookie_samesite,
        path=cookie_path,
        domain=cfg.cookie_domain or None,
    )
    # Optional CHIPS Partitioned attribute for cross-site fallback browsers.
    if cfg.cookie_partitioned and cfg.cookie_secure:
        existing = response.headers.getlist("set-cookie")
        if existing and "Partitioned" not in existing[-1]:
            updated = f"{existing[-1]}; Partitioned"
            raw_headers = [
                (k, v) for k, v in response.raw_headers if k.lower() != b"set-cookie"
            ]
            for item in existing[:-1] + [updated]:
                raw_headers.append((b"set-cookie", item.encode("latin-1")))
            response.raw_headers = raw_headers


def clear_refresh_cookie(response: Response, settings: Settings | None = None) -> None:
    cfg = settings or get_settings()
    response.delete_cookie(
        key=cfg.refresh_cookie_name,
        path=f"{cfg.api_v1_prefix}/auth",
        domain=cfg.cookie_domain or None,
        httponly=True,
        secure=cfg.cookie_secure,
        samesite=cfg.cookie_samesite,
    )


def verify_cookie_request_origin(request: Request, settings: Settings | None = None) -> None:
    """CSRF guard for cookie-authenticated endpoints (/auth/refresh, /auth/logout)."""
    cfg = settings or get_settings()
    origin = request.headers.get("origin")
    if origin:
        normalized = origin.rstrip("/")
        if normalized not in cfg.cors_origin_list:
            raise AppError(
                status_code=403,
                code="INVALID_ORIGIN",
                message="Request origin is not permitted.",
            )
    elif cfg.app_env == "production":
        raise AppError(
            status_code=403,
            code="INVALID_ORIGIN",
            message="Missing Origin header for cookie-authenticated request.",
        )

    if cfg.require_csrf_header_for_cookie_auth:
        header_val = request.headers.get(cfg.csrf_header_name)
        if header_val != cfg.csrf_header_value:
            raise AppError(
                status_code=403,
                code="CSRF_HEADER_MISSING",
                message="Missing required anti-CSRF request header.",
            )
