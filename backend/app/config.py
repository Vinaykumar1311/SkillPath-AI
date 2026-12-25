from __future__ import annotations

from functools import lru_cache

from pydantic import AliasChoices, Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "SkillPath AI"
    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.5-flash-lite"
    tavily_api_key: str = ""
    rapidapi_key: str = ""
    database_url: str = "sqlite:///./data/skillpath.db"
    checkpoint_db: str = Field(
        default="./data/skillpath_checkpoints.db",
        validation_alias=AliasChoices("SKILLPATH_CHECKPOINT_DB", "CHECKPOINT_DB"),
    )
    cors_origins: str = "http://localhost:5176,http://127.0.0.1:5176"
    jsearch_country: str = "in"

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    @property
    def cors_origin_list(self) -> list[str]:
        return [item.strip() for item in self.cors_origins.split(",") if item.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
