"""Authentication & profile endpoints (/api/v1/auth/*)."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Request, Response, status
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import get_db
from app.core.errors import AppError
from app.core.rate_limit import get_client_ip, rate_limiter
from app.core.security import (
    clear_refresh_cookie,
    set_refresh_cookie,
    verify_cookie_request_origin,
)
from app.models.user import User
from app.routes.deps import get_current_user, require_role
from app.schemas.auth import (
    DeleteAccountRequest,
    LoginRequest,
    RefreshResponse,
    RegisterRequest,
    TokenResponse,
    UpdateProfileRequest,
    UserResponse,
)
from app.services.activity_service import record_activity
from app.services.auth_service import (
    delete_user_account,
    login_user,
    register_user,
    revoke_refresh_token,
    rotate_refresh_token,
)
from app.services.retention_service import cleanup_expired_data
from app.services.storage_service import StorageBackend, storage_dependency

router = APIRouter(prefix="/auth", tags=["auth"])


def _req_id(request: Request) -> str:
    return getattr(request.state, "request_id", "unknown")


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register(
    payload: RegisterRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> TokenResponse:
    settings = get_settings()
    if settings.rate_limit_enabled:
        rate_limiter.check(
            key=f"register:ip:{get_client_ip(request)}",
            limit=settings.rate_limit_register_per_minute,
            window_seconds=60,
        )

    user, access_token, expires_in, raw_refresh = register_user(
        db,
        email=payload.email,
        full_name=payload.full_name,
        password=payload.password,
        user_agent=request.headers.get("user-agent"),
        settings=settings,
    )
    set_refresh_cookie(response, raw_refresh, settings=settings)
    record_activity(
        db,
        action="auth.register",
        status_code=201,
        request_id=_req_id(request),
        user_id=user.id,
        resource_type="user",
        resource_id=user.id,
    )
    return TokenResponse(
        access_token=access_token,
        expires_in_seconds=expires_in,
        user=UserResponse.model_validate(user),
    )


@router.post("/login", response_model=TokenResponse)
def login(
    payload: LoginRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> TokenResponse:
    settings = get_settings()
    if settings.rate_limit_enabled:
        rate_limiter.check(
            key=f"login:ip:{get_client_ip(request)}",
            limit=settings.rate_limit_login_ip_per_minute,
            window_seconds=60,
        )
        rate_limiter.check(
            key=f"login:email:{payload.email}",
            limit=settings.rate_limit_login_email_per_minute,
            window_seconds=60,
        )

    user, access_token, expires_in, raw_refresh = login_user(
        db,
        email=payload.email,
        password=payload.password,
        user_agent=request.headers.get("user-agent"),
        settings=settings,
    )
    set_refresh_cookie(response, raw_refresh, settings=settings)
    record_activity(
        db,
        action="auth.login",
        status_code=200,
        request_id=_req_id(request),
        user_id=user.id,
        resource_type="user",
        resource_id=user.id,
    )
    return TokenResponse(
        access_token=access_token,
        expires_in_seconds=expires_in,
        user=UserResponse.model_validate(user),
    )


@router.post("/refresh", response_model=RefreshResponse)
def refresh(
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> RefreshResponse:
    settings = get_settings()
    if settings.rate_limit_enabled:
        rate_limiter.check(
            key=f"refresh:ip:{get_client_ip(request)}",
            limit=settings.rate_limit_refresh_per_minute,
            window_seconds=60,
        )
    verify_cookie_request_origin(request, settings=settings)

    raw_cookie = request.cookies.get(settings.refresh_cookie_name)
    try:
        access_token, expires_in, new_refresh = rotate_refresh_token(
            db,
            raw_token=raw_cookie,
            user_agent=request.headers.get("user-agent"),
            settings=settings,
        )
    except AppError as exc:
        if exc.status_code == 401:
            exc_headers = dict(exc.headers or {})
            tmp_resp = Response()
            clear_refresh_cookie(tmp_resp, settings=settings)
            if "set-cookie" in tmp_resp.headers:
                exc_headers["Set-Cookie"] = tmp_resp.headers["set-cookie"]
            raise AppError(
                status_code=exc.status_code,
                code=exc.code,
                message=exc.message,
                details=exc.details,
                headers=exc_headers,
            ) from exc
        raise
    set_refresh_cookie(response, new_refresh, settings=settings)
    return RefreshResponse(access_token=access_token, expires_in_seconds=expires_in)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(
    request: Request,
    db: Session = Depends(get_db),
) -> Response:
    settings = get_settings()
    if settings.rate_limit_enabled:
        rate_limiter.check(
            key=f"logout:ip:{get_client_ip(request)}",
            limit=settings.rate_limit_refresh_per_minute,
            window_seconds=60,
        )
    verify_cookie_request_origin(request, settings=settings)

    raw_cookie = request.cookies.get(settings.refresh_cookie_name)
    user_id = revoke_refresh_token(db, raw_token=raw_cookie)
    record_activity(
        db,
        action="auth.logout",
        status_code=204,
        request_id=_req_id(request),
        user_id=user_id,
    )
    resp = Response(status_code=status.HTTP_204_NO_CONTENT)
    clear_refresh_cookie(resp, settings=settings)
    return resp


@router.get("/me", response_model=UserResponse)
def get_me(current_user: User = Depends(get_current_user)) -> UserResponse:
    return UserResponse.model_validate(current_user)


@router.patch("/me", response_model=UserResponse)
def update_me(
    payload: UpdateProfileRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserResponse:
    if payload.full_name is not None:
        current_user.full_name = payload.full_name.strip()
    if payload.preferred_theme is not None:
        current_user.preferred_theme = payload.preferred_theme
    db.commit()
    db.refresh(current_user)
    record_activity(
        db,
        action="auth.update_profile",
        status_code=200,
        request_id=_req_id(request),
        user_id=current_user.id,
        resource_type="user",
        resource_id=current_user.id,
    )
    return UserResponse.model_validate(current_user)


@router.delete("/me", status_code=status.HTTP_200_OK)
def delete_me(
    payload: DeleteAccountRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    storage: StorageBackend = Depends(storage_dependency),
) -> Response:
    settings = get_settings()
    if settings.rate_limit_enabled:
        rate_limiter.check(
            key=f"delete_account:user:{current_user.id}",
            limit=settings.rate_limit_account_delete_per_minute,
            window_seconds=60,
        )
    cleanup = delete_user_account(
        db,
        user=current_user,
        password=payload.password,
        storage=storage,
        settings=settings,
    )
    record_activity(
        db,
        action="auth.account_deleted",
        status_code=200,
        request_id=_req_id(request),
        user_id=None,
        resource_type="user",
    )
    import json

    resp = Response(
        content=json.dumps({"deleted": True, **cleanup}),
        status_code=status.HTTP_200_OK,
        media_type="application/json",
    )
    clear_refresh_cookie(resp, settings=settings)
    return resp


@router.get("/admin/ping")
def admin_ping(admin_user: User = Depends(require_role("admin"))) -> dict:
    return {"status": "ok", "role": admin_user.role}


@router.post("/admin/retention/cleanup")
def run_retention_cleanup(
    request: Request,
    admin_user: User = Depends(require_role("admin")),
    db: Session = Depends(get_db),
    storage: StorageBackend = Depends(storage_dependency),
) -> dict[str, int]:
    summary = cleanup_expired_data(db, storage=storage, settings=get_settings())
    record_activity(
        db,
        action="admin.retention_cleanup",
        status_code=200,
        request_id=_req_id(request),
        user_id=admin_user.id,
    )
    return summary
