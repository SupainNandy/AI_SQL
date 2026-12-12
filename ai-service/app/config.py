from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables or .env."""

    groq_api_key: str = ""
    groq_model: str = "llama-3.3-70b-versatile"
    analytics_database_url: str = (
        "postgresql://analytics_reader:analytics_readonly_dev_pw@localhost:5432/analytics_db"
    )
    max_sql_retries: int = 3
    max_result_rows: int = 500

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )


settings = Settings()
