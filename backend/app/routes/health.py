"""Health and readiness probes (no secrets or internals exposed)."""

from fastapi import APIRouter
from fastapi.responses import JSONResponse

from app.core.config import get_settings
from app.core.database import check_database_connection

router = APIRouter(tags=["health"])


@router.get("/health")
def health() -> dict:
    settings = get_settings()
    return {
        "status": "ok",
        "service": "draftiq-api",
        "version": settings.app_version,
    }


@router.get("/health/ready")
def readiness() -> JSONResponse:
    db_ok = check_database_connection()
    if not db_ok:
        return JSONResponse(
            status_code=503,
            content={"status": "degraded", "checks": {"database": "unreachable"}},
        )
    return JSONResponse(
        status_code=200,
        content={"status": "ready", "checks": {"database": "ok"}},
    )
