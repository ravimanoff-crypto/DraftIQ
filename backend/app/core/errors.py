"""Unified error types and FastAPI global exception handlers."""

from __future__ import annotations

import logging
from datetime import datetime, timezone
from typing import Any

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy.exc import IntegrityError, OperationalError

logger = logging.getLogger("draftiq.errors")


class AppError(Exception):
    """Domain error translated cleanly into the standard DraftIQ JSON error envelope."""

    def __init__(
        self,
        *,
        status_code: int,
        code: str,
        message: str,
        details: list[dict[str, Any]] | None = None,
        headers: dict[str, str] | None = None,
    ) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.code = code
        self.message = message
        self.details = details or []
        self.headers = headers


def _request_id(request: Request) -> str:
    return getattr(request.state, "request_id", "unknown")


def build_error_response(
    *,
    request: Request,
    status_code: int,
    code: str,
    message: str,
    details: list[dict[str, Any]] | None = None,
    headers: dict[str, str] | None = None,
) -> JSONResponse:
    rid = _request_id(request)
    resp_headers = dict(headers or {})
    resp_headers["X-Request-ID"] = rid
    return JSONResponse(
        status_code=status_code,
        headers=resp_headers,
        content={
            "error": {
                "code": code,
                "message": message,
                "details": details or [],
                "request_id": rid,
                "timestamp": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
            }
        },
    )


def register_exception_handlers(app: FastAPI) -> None:
    @app.exception_handler(AppError)
    async def handle_app_error(request: Request, exc: AppError) -> JSONResponse:
        return build_error_response(
            request=request,
            status_code=exc.status_code,
            code=exc.code,
            message=exc.message,
            details=exc.details,
            headers=exc.headers,
        )

    @app.exception_handler(RequestValidationError)
    async def handle_validation_error(
        request: Request, exc: RequestValidationError
    ) -> JSONResponse:
        # Strip raw submitted input values so passwords/resume text never echo back.
        details = [
            {
                "field": ".".join(str(part) for part in err.get("loc", []) if part != "body"),
                "reason": err.get("msg", "Invalid value."),
            }
            for err in exc.errors()
        ]
        return build_error_response(
            request=request,
            status_code=422,
            code="VALIDATION_ERROR",
            message="Please review the highlighted fields.",
            details=details,
        )

    @app.exception_handler(HTTPException)
    async def handle_http_exception(request: Request, exc: HTTPException) -> JSONResponse:
        code_map = {
            401: "UNAUTHENTICATED",
            403: "FORBIDDEN",
            404: "RESOURCE_NOT_FOUND",
            409: "CONFLICT",
            429: "RATE_LIMITED",
        }
        return build_error_response(
            request=request,
            status_code=exc.status_code,
            code=code_map.get(exc.status_code, "HTTP_ERROR"),
            message=str(exc.detail) if exc.detail else "Request failed.",
            headers=dict(exc.headers) if exc.headers else None,
        )

    @app.exception_handler(IntegrityError)
    async def handle_integrity_error(request: Request, exc: IntegrityError) -> JSONResponse:
        logger.warning(
            "Database integrity conflict",
            extra={"request_id": _request_id(request), "error_code": "CONFLICT"},
        )
        return build_error_response(
            request=request,
            status_code=409,
            code="CONFLICT",
            message="A database constraint prevented this operation.",
        )

    @app.exception_handler(OperationalError)
    async def handle_operational_error(request: Request, exc: OperationalError) -> JSONResponse:
        logger.error(
            "Database unavailable",
            extra={"request_id": _request_id(request), "error_code": "SERVICE_UNAVAILABLE"},
        )
        return build_error_response(
            request=request,
            status_code=503,
            code="SERVICE_UNAVAILABLE",
            message="Database service is temporarily unavailable.",
        )

    @app.exception_handler(Exception)
    async def handle_unexpected_error(request: Request, exc: Exception) -> JSONResponse:
        logger.exception(
            "Unhandled application error",
            extra={"request_id": _request_id(request), "error_code": "INTERNAL_ERROR"},
        )
        rid = _request_id(request)
        return build_error_response(
            request=request,
            status_code=500,
            code="INTERNAL_ERROR",
            message=f"Something went wrong. Reference ID: {rid}",
        )
