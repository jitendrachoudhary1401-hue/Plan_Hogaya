from pathlib import Path
from typing import List, Optional
from pydantic_settings import BaseSettings, SettingsConfigDict


WORKSPACE_ROOT = Path(__file__).resolve().parents[3]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(WORKSPACE_ROOT / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_env: str = "development"
    app_name: str = "Plan_Hogaya API"
    app_secret_key: str = "dev-only-change-in-production-32bytes"
    access_token_expire_minutes: int = 720

    # Default PostgreSQL URL; tests/local without Postgres can override DATABASE_URL
    database_url: str = f"sqlite:///{(WORKSPACE_ROOT / 'backend' / 'plan_hogaya_dev.db').as_posix()}"
    redis_url: str = "redis://localhost:6379/0"
    cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000,https://plan-hogaya.vercel.app"
    cors_origin_regex: Optional[str] = r"https://plan-hogaya(-[a-z0-9-]+)?\.vercel\.app"

    @property
    def cors_origin_list(self) -> List[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


settings = Settings()
