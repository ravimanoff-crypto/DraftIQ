"""Environment-driven application settings (validated via Pydantic Settings)."""

from functools import lru_cache
from typing import Literal

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(".env", "../.env"),
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    # Application
    app_env: Literal["development", "test", "production"] = "development"
    app_name: str = "DraftIQ"
    app_version: str = "0.4.0"
    api_v1_prefix: str = "/api/v1"
    log_level: str = "INFO"

    # Database (PostgreSQL only — never hardcode real credentials)
    database_url: str = Field(
        default="postgresql+psycopg://draftiq_user:CHANGE_ME@localhost:5432/draftiq"
    )

    # Authentication & Cross-Domain Cookie Settings
    jwt_secret_key: str = Field(default="dev-only-change-me-use-48-byte-random-secret")
    jwt_algorithm: Literal["HS256"] = "HS256"
    jwt_access_token_expire_minutes: int = Field(default=15, ge=1, le=60)
    refresh_token_expire_days: int = Field(default=7, ge=1, le=30)
    refresh_cookie_name: str = "draftiq_refresh"
    cookie_secure: bool = False
    cookie_samesite: Literal["lax", "strict", "none"] = "lax"
    cookie_partitioned: bool = False
    cookie_domain: str | None = None
    require_csrf_header_for_cookie_auth: bool = True
    csrf_header_name: str = "X-Requested-With"
    csrf_header_value: str = "DraftIQ"

    # CORS
    cors_origins: str = "http://localhost:5173"

    # Auth Rate Limits
    rate_limit_enabled: bool = True
    rate_limit_register_per_minute: int = 5
    rate_limit_login_ip_per_minute: int = 10
    rate_limit_login_email_per_minute: int = 5
    rate_limit_refresh_per_minute: int = 30
    rate_limit_upload_per_minute: int = 10
    rate_limit_parse_per_minute: int = 30
    rate_limit_analysis_per_minute: int = 20
    rate_limit_account_delete_per_minute: int = 5

    # Data Retention Policies (days)
    retention_refresh_session_days: int = Field(default=7, ge=1, le=90)
    retention_activity_days: int = Field(default=90, ge=7, le=365)
    retention_failed_resume_days: int = Field(default=7, ge=1, le=90)

    # Resume Upload, Private Storage & OCR Pipeline (Phase 5)
    storage_backend: Literal["local", "s3"] = "local"
    upload_storage_dir: str = "storage"
    max_upload_size_mb: int = Field(default=5, ge=1, le=50)
    max_pdf_pages: int = Field(default=15, ge=1, le=100)
    ocr_min_chars_threshold: int = Field(default=100, ge=0)
    ocr_render_dpi: int = Field(default=200, ge=72, le=400)
    tesseract_cmd: str = ""
    s3_bucket: str = ""
    s3_endpoint_url: str = ""
    s3_region: str = ""
    s3_access_key_id: str = ""
    s3_secret_access_key: str = ""

    # Optional LLM explanation layer (Phase 9 — STRICTLY OFF by default)
    llm_explanation_enabled: bool = False
    llm_provider: Literal["disabled", "custom_http"] = "disabled"
    llm_api_key: str = ""
    llm_api_url: str = ""
    # Matching engine fallback policy (False by default so missing embedding model fails loudly)
    allow_tfidf_only_fallback: bool = False
    embedding_model_name: str = "sentence-transformers/all-MiniLM-L6-v2"

    # Optional Error Monitoring (Phase 14 — Sentry Developer Free; OFF when SENTRY_DSN is empty)
    sentry_dsn: str = ""
    sentry_traces_sample_rate: float = Field(default=0.0, ge=0.0, le=1.0)

    @field_validator("cookie_samesite", mode="before")
    @classmethod
    def _lowercase_samesite(cls, value: str) -> str:
        return value.lower() if isinstance(value, str) else value

    @property
    def cors_origin_list(self) -> list[str]:
        origins = [item.strip().rstrip("/") for item in self.cors_origins.split(",") if item.strip()]
        if "*" in origins:
            raise ValueError("CORS_ORIGINS cannot contain '*' when cookie credentials are enabled.")
        return origins

    def validate_production_safety(self) -> None:
        if self.app_env == "production":
            if (
                len(self.jwt_secret_key) < 32
                or "CHANGE_ME" in self.jwt_secret_key
                or self.jwt_secret_key.startswith("dev-only-")
            ):
                raise ValueError("Production requires a strong random JWT_SECRET_KEY (>= 32 chars).")
            if "CHANGE_ME" in self.database_url:
                raise ValueError("Production requires a real DATABASE_URL (not placeholder CHANGE_ME).")
            if not self.cookie_secure:
                raise ValueError("Production requires COOKIE_SECURE=true.")
            if self.cookie_samesite == "none" and not self.cookie_secure:
                raise ValueError("SameSite=None requires COOKIE_SECURE=true.")
            if self.storage_backend == "s3" and (
                not self.s3_bucket or not self.s3_access_key_id or not self.s3_secret_access_key
            ):
                raise ValueError(
                    "Production with STORAGE_BACKEND=s3 requires S3_BUCKET, S3_ACCESS_KEY_ID, and S3_SECRET_ACCESS_KEY."
                )


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    settings = Settings()
    settings.validate_production_safety()
    return settings
