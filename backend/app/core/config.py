from pathlib import Path
from typing import List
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
    app_secret_key: str = "resolvetrip-dev-secret-change-in-production-32bytes"
    access_token_expire_minutes: int = 720
    database_url: str = f"sqlite:///{(WORKSPACE_ROOT / 'backend' / 'resolvetrip.db').as_posix()}"
    cors_origins: str = "http://localhost:5173,http://localhost:3000,http://localhost:8080"
    provider_adapter_mode: str = "fixture"
    demo_seed_on_startup: bool = True
    fare_rules_csv_path: str = str(WORKSPACE_ROOT / "Mumbai-Navi-Mumbai-Fare-Rules.csv")

    @property
    def cors_origin_list(self) -> List[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


settings = Settings()
