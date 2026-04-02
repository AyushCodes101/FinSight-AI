from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(BACKEND_DIR / ".env"),
        env_file_encoding="utf-8",
        case_sensitive=False,
    )

    mongodb_uri: str = "mongodb://localhost:27017"
    mongodb_db_name: str = "finsight_ai"
    api_host: str = "0.0.0.0"
    api_port: int = 8000
    cors_origins: str = (
        "http://localhost:19006,http://127.0.0.1:19006,http://localhost:8081"
    )
    default_monthly_budget: float = 20000.0
    groq_api_key: str = ""
    groq_model: str = "llama-3.1-8b-instant"
    groq_api_base: str = "https://api.groq.com/openai/v1"
    llm_timeout_seconds: float = 20.0
    otp_expiry_minutes: int = 5
    otp_secret: str = "change-this-secret"
    allow_dev_otp_preview: bool = True
    session_expiry_days: int = 0
    google_login_mock_enabled: bool = True
    google_client_id: str = ""

    @property
    def parsed_cors_origins(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
