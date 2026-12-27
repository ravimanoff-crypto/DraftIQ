"""Safe structured logging that redacts secrets, tokens, passwords, and resume contents."""

from __future__ import annotations

import logging
import re

_SENSITIVE_PATTERNS = [
    re.compile(r"(Bearer\s+)[A-Za-z0-9\-._~+/]+=*", re.IGNORECASE),
    re.compile(
        r"((?:password|password_hash|token|access_token|refresh_token|jwt|secret|secret_key|api_key|llm_api_key|s3_secret_access_key|authorization|cookie|set-cookie|database_url)\s*[:=]\s*)([^\s,;'\"]+)",
        re.IGNORECASE,
    ),
    re.compile(r"\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b"),
    re.compile(r"(draftiq_refresh=)[^;\s]+", re.IGNORECASE),
]

_BLOCKED_ATTRS = frozenset(
    {
        "password",
        "password_hash",
        "token",
        "access_token",
        "refresh_token",
        "authorization",
        "cookie",
        "extracted_text",
        "resume_text",
        "raw_resume",
    }
)


def redact_text(value: str) -> str:
    redacted = value
    for pattern in _SENSITIVE_PATTERNS:
        if pattern.groups >= 2:
            redacted = pattern.sub(r"\1[REDACTED]", redacted)
        elif pattern.groups == 1:
            redacted = pattern.sub(r"\1[REDACTED]", redacted)
        else:
            redacted = pattern.sub("[REDACTED_JWT]", redacted)
    return redacted


class RedactionFilter(logging.Filter):
    """Scrubs sensitive fields from log messages and extra metadata."""

    def filter(self, record: logging.LogRecord) -> bool:
        try:
            rendered = record.getMessage()
            record.msg = redact_text(rendered)
            record.args = ()
        except Exception:
            record.msg = "[UNFORMATTABLE_LOG_MESSAGE]"
            record.args = ()

        for attr in list(record.__dict__.keys()):
            if attr.lower() in _BLOCKED_ATTRS:
                record.__dict__[attr] = "[REDACTED]"
            elif isinstance(record.__dict__[attr], str):
                record.__dict__[attr] = redact_text(record.__dict__[attr])
        return True


def configure_logging(level: str = "INFO") -> None:
    handler = logging.StreamHandler()
    handler.addFilter(RedactionFilter())
    handler.setFormatter(
        logging.Formatter(
            fmt="%(asctime)s level=%(levelname)s logger=%(name)s msg=%(message)s",
            datefmt="%Y-%m-%dT%H:%M:%SZ",
        )
    )
    root = logging.getLogger()
    root.setLevel(getattr(logging, level.upper(), logging.INFO))
    root.handlers = [handler]
