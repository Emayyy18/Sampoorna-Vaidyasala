from functools import lru_cache
from typing import Literal

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    environment: Literal["development", "staging", "production", "test"] = "development"
    debug: bool = False

    # Clinic brand overrides
    clinic_name: str = "Sampoorna Vaidyasala"
    clinic_domain: str = "http://localhost:3000"

    # SQL Database (SQLite with aiosqlite locally by default; PostgreSQL with asyncpg in prod)
    database_url: str = "sqlite+aiosqlite:///./sampoorna_clinic.db"
    database_echo: bool = False
    use_in_memory_db: bool = False

    # Redis
    redis_url: str = "redis://localhost:6379/0"
    use_in_memory_redis: bool = True

    # Security & Crypto
    jwt_secret_key: str = Field(
        default="dev-only-change-me-to-64-char-random-secret-key-for-jwt-signing",
        min_length=32,
    )
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 15
    refresh_token_expire_days: int = 7
    field_encryption_key: str = "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA="
    signed_url_secret: str = Field(
        default="dev-only-change-me-signed-url-hmac-secret",
        min_length=16,
    )
    otp_hmac_secret: str = Field(
        default="dev-only-change-me-otp-hmac-secret",
        min_length=16,
    )

    # CORS / Hosts
    cors_origins: list[str] = ["http://localhost:3000", "http://127.0.0.1:3000"]
    allowed_hosts: list[str] = ["localhost", "127.0.0.1", "testserver"]

    # Bot Protection
    captcha_provider: Literal["none", "turnstile", "hcaptcha"] = "none"
    captcha_secret_key: str = ""

    # Storage
    private_storage_dir: str = "./storage_private"
    max_upload_mb: int = 10

    # Providers
    sms_provider: Literal["console", "msg91", "twilio"] = "console"
    whatsapp_provider: Literal["console", "meta_whatsapp"] = "console"
    email_provider: Literal["console", "resend"] = "console"
    msg91_auth_key: str = ""
    msg91_sender_id: str = "SMPRNA"
    msg91_template_id: str = ""
    twilio_account_sid: str = ""
    twilio_auth_token: str = ""
    twilio_from_number: str = ""
    whatsapp_cloud_token: str = ""
    whatsapp_phone_number_id: str = ""
    resend_api_key: str = ""
    email_from: str = "Sampoornavaidyasalai@gmail.com"
    staff_alert_email: str = ""
    staff_alert_phone: str = ""

    video_provider: Literal["signed_jitsi", "custom"] = "signed_jitsi"
    video_base_url: str = "https://meet.jit.si"

    # Google Sheets Forms & Data Sync (disabled | mock | service_account | webhook)
    google_sheets_mode: Literal["disabled", "mock", "service_account", "webhook"] = "mock"
    google_sheets_owner_email: str = "sampoornavaidyasalai@gmail.com"
    google_sheets_spreadsheet_id: str = "1PxTvd-yEAiil7mb_sK_7ux0Tr6LrKdIOJ8r1aSfA0GY"
    google_service_account_json: str = ""
    google_sheets_webhook_url: str = ""
    google_sheets_webhook_secret: str = ""

    sentry_dsn: str = ""
    log_level: str = "INFO"

    @field_validator("debug")
    @classmethod
    def disallow_debug_in_prod(cls, v: bool, info) -> bool:
        env = info.data.get("environment")
        if env == "production" and v:
            raise ValueError("DEBUG must be false in production")
        return v

    @field_validator("jwt_secret_key")
    @classmethod
    def disallow_dev_jwt_in_prod(cls, v: str, info) -> str:
        env = info.data.get("environment")
        if env == "production" and "dev-only-change-me" in v:
            raise ValueError("JWT_SECRET_KEY must be changed for production")
        return v


@lru_cache
def get_settings() -> Settings:
    return Settings()
