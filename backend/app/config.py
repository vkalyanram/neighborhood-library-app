from pydantic_settings import BaseSettings
from pydantic import ConfigDict


class Settings(BaseSettings):
    model_config = ConfigDict(env_file=".env", env_file_encoding="utf-8")

    database_url: str = "postgresql://postgres:password@localhost:5432/neighborhood_library"
    # App-level settings
    app_title: str = "Neighborhood Library API"
    app_version: str = "1.0.0"
    cors_origins: list[str] = ["http://localhost:3000"]


settings = Settings()
