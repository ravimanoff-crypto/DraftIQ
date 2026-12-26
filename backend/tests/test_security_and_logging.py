"""Unit tests that run without requiring a live PostgreSQL database."""

from __future__ import annotations

import logging
from datetime import datetime, timedelta, timezone
from uuid import uuid4

import jwt
import pytest

from app.core.config import Settings
from app.core.errors import AppError
from app.core.logging import RedactionFilter, redact_text
from app.core.rate_limit import InMemoryRateLimiter
from app.core.security import (
    create_access_token,
    decode_access_token,
    generate_refresh_token,
    hash_password,
    hash_refresh_token,
    verify_password,
)


def test_argon2_password_hashing_round_trip():
    plain = "SecurePassword!2026"
    hashed = hash_password(plain)
    assert hashed != plain
    assert hashed.startswith("$argon2")
    assert verify_password(plain, hashed) is True
    assert verify_password("WrongPassword!2026", hashed) is False


def test_refresh_token_is_hashed_and_unique():
    t1 = generate_refresh_token()
    t2 = generate_refresh_token()
    assert t1 != t2
    assert len(t1) >= 48
    assert hash_refresh_token(t1) != t1
    assert len(hash_refresh_token(t1)) == 64


def test_access_token_round_trip_and_expiry():
    cfg = Settings(jwt_secret_key="x" * 48, jwt_access_token_expire_minutes=15)
    uid = uuid4()
    token, expires_in = create_access_token(user_id=uid, role="user", settings=cfg)
    assert expires_in == 900
    payload = decode_access_token(token, settings=cfg)
    assert payload["sub"] == str(uid)
    assert payload["role"] == "user"

    expired = jwt.encode(
        {
            "sub": str(uid),
            "role": "user",
            "type": "access",
            "exp": int((datetime.now(timezone.utc) - timedelta(minutes=1)).timestamp()),
        },
        cfg.jwt_secret_key,
        algorithm=cfg.jwt_algorithm,
    )
    with pytest.raises(AppError) as exc:
        decode_access_token(expired, settings=cfg)
    assert exc.value.code == "TOKEN_EXPIRED"


def test_log_redaction_scrubs_secrets_and_resume_text():
    raw = (
        "Authorization: Bearer abc.def.ghi password=MySecret123 "
        "draftiq_refresh=tok_999 database_url=postgresql+psycopg://u:p@h/db"
    )
    scrubbed = redact_text(raw)
    assert "abc.def.ghi" not in scrubbed
    assert "MySecret123" not in scrubbed
    assert "tok_999" not in scrubbed
    assert "u:p@h" not in scrubbed

    flt = RedactionFilter()
    rec = logging.LogRecord("test", logging.INFO, __file__, 1, "ok", (), None)
    rec.extracted_text = "Confidential candidate resume content"
    rec.password = "SecretPass"
    assert flt.filter(rec) is True
    assert rec.extracted_text == "[REDACTED]"
    assert rec.password == "[REDACTED]"


def test_rate_limiter_enforces_limit_with_retry_after():
    limiter = InMemoryRateLimiter()
    limiter.check(key="login:ip:127.0.0.1", limit=2, window_seconds=60)
    limiter.check(key="login:ip:127.0.0.1", limit=2, window_seconds=60)
    with pytest.raises(AppError) as exc:
        limiter.check(key="login:ip:127.0.0.1", limit=2, window_seconds=60)
    assert exc.value.status_code == 429
    assert exc.value.code == "RATE_LIMITED"
    assert "Retry-After" in (exc.value.headers or {})


def test_production_config_rejects_weak_secret_and_wildcard_cors():
    with pytest.raises(ValueError):
        Settings(app_env="production", jwt_secret_key="short", cookie_secure=True).validate_production_safety()
    with pytest.raises(ValueError):
        Settings(cors_origins="*").cors_origin_list
