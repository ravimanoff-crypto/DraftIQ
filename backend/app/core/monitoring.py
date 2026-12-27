"""Optional privacy-safe Sentry error monitoring (strictly OFF when SENTRY_DSN is empty)."""

from __future__ import annotations

import logging
from typing import Any

from app.core.config import Settings
from app.core.logging import redact_text

logger = logging.getLogger("draftiq.monitoring")

_INITIALIZED = False
_SCRUBBED_HEADERS = frozenset({"authorization", "cookie", "set-cookie", "x-forwarded-for"})


def scrub_event(event: dict[str, Any], _hint: dict[str, Any] | None = None) -> dict[str, Any]:
    """Strip PII, request bodies, auth headers, tokens, and resume text before leaving the server."""
    req = event.get("request")
    if isinstance(req, dict):
        req.pop("data", None)
        req.pop("cookies", None)
        headers = req.get("headers")
        if isinstance(headers, dict):
            for key in list(headers.keys()):
                if key.lower() in _SCRUBBED_HEADERS:
                    headers[key] = "[REDACTED]"
                elif isinstance(headers[key], str):
                    headers[key] = redact_text(headers[key])

    message = event.get("message")
    if isinstance(message, str):
        event["message"] = redact_text(message)

    exception = event.get("exception")
    if isinstance(exception, dict):
        for value in exception.get("values", []):
            if isinstance(value, dict) and isinstance(value.get("value"), str):
                value["value"] = redact_text(value["value"])

    return event


def init_error_monitoring(settings: Settings) -> bool:
    """Initialize Sentry only when SENTRY_DSN is configured; return True if enabled."""
    global _INITIALIZED
    if _INITIALIZED or not settings.sentry_dsn.strip():
        return False

    try:
        import sentry_sdk
    except ImportError:
        logger.warning("SENTRY_DSN is set but sentry-sdk is not installed; skipping monitoring.")
        return False

    sentry_sdk.init(
        dsn=settings.sentry_dsn.strip(),
        environment=settings.app_env,
        release=f"draftiq-api@{settings.app_version}",
        send_default_pii=False,
        traces_sample_rate=settings.sentry_traces_sample_rate,
        before_send=scrub_event,
    )
    _INITIALIZED = True
    logger.info("Sentry error monitoring initialized (PII scrubbing enabled)")
    return True
