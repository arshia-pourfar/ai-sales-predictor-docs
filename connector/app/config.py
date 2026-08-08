import base64
import os

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    app_name: str = "AI Sales Connector"
    app_version: str = "1.0.0"

    ai_database_url: str = (
        "postgresql://admin:admin123@localhost:5432/ai_sales"
    )

    gateway_url: str = "http://localhost:3000"

    connector_api_key: str = "change-me"

    # Base64-encoded 32-byte AES key.
    encryption_key: str = ""

    sync_enabled: bool = True
    sync_interval_seconds: int = 1800

    log_level: str = "info"

    allow_origins: str = "*"

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    @property
    def encryption_secret(self) -> bytes:
        """Return the raw 32-byte key, deriving from the base64 value supplied.

        If no key is configured, fall back to a deterministic development key
        derived from a clearly-dev constant. In production the environment
        variable must always be set.
        """
        if self.encryption_key:
            try:
                return base64.b64decode(self.encryption_key)
            except Exception:
                # Support plain (non-b64) 32-char keys too.
                key = self.encryption_key.encode("utf-8")
                if len(key) >= 32:
                    return key[:32]
                return key + b"0" * (32 - len(key))
        # DEV fallback — never used in production.
        return b"CONNECTOR_DEV_KEY_" + b"0" * 14


settings = Settings()