"""Central application configuration."""

import json
from enum import StrEnum
from functools import lru_cache
from os import getenv
from pathlib import Path
from typing import Annotated, Literal

from pydantic import Field, SecretStr, field_validator, model_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict


class Environment(StrEnum):
    """Supported application environments."""

    DEVELOPMENT = "development"
    TESTING = "testing"
    STAGING = "staging"
    PRODUCTION = "production"


class Settings(BaseSettings):
    """Strongly typed, environment-aware application settings."""

    model_config = SettingsConfigDict(
        env_file=None,
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    app_name: str = "DocuMind"
    app_env: Environment = Environment.DEVELOPMENT
    debug: bool = False
    log_level: str = "INFO"
    log_format: Literal["console", "json"] = "console"
    api_v1_prefix: str = "/api/v1"

    database_url: str = "postgresql+asyncpg://documind:documind@localhost:5432/documind"
    database_pool_size: int = 5
    database_max_overflow: int = 10
    database_pool_recycle: int = 1800
    redis_url: str = "redis://localhost:6379/0"
    qdrant_url: str = "http://localhost:6333"
    qdrant_collection: str = "documents"
    qdrant_api_key: SecretStr = SecretStr("")
    qdrant_timeout_seconds: float = 30.0
    qdrant_max_retries: int = 3
    local_storage_path: Path = Path("./storage")
    document_upload_max_bytes: int = 25 * 1024 * 1024
    chunk_size_chars: int = 1000
    chunk_overlap_chars: int = 200
    cors_origins: Annotated[list[str], NoDecode] = Field(
        default_factory=lambda: ["http://localhost:3000"]
    )

    openai_api_key: SecretStr = SecretStr("")
    google_api_key: SecretStr = SecretStr("")
    ai_provider: str = "openai"
    ai_model: str = "gpt-4o-mini"
    embedding_provider: str = "openai"
    embedding_model: str = "text-embedding-3-small"
    embedding_dimensions: int = 1536
    embedding_batch_size: int = 64
    embedding_timeout_seconds: float = 30.0
    embedding_max_retries: int = 3
    llm_provider: str = "openai"
    llm_model: str = "gpt-4o-mini"
    llm_timeout_seconds: float = 30.0
    llm_max_retries: int = 3
    llm_max_output_tokens: int = 1024
    rag_context_chars: int = 12000
    rag_history_chars: int = 4000
    rag_retrieval_limit: int = 6
    otel_service_name: str = "documind-backend"
    otel_exporter_otlp_endpoint: str | None = None
    otel_traces_sample_rate: float = Field(default=1.0, ge=0.0, le=1.0)
    otel_metrics_export_interval_ms: int = Field(default=15000, gt=0)
    langfuse_public_key: SecretStr = SecretStr("")
    langfuse_secret_key: SecretStr = SecretStr("")
    langfuse_base_url: str = "https://cloud.langfuse.com"
    metrics_enabled: bool = True
    rate_limit_auth: str = "10/minute"
    rate_limit_general: str = "120/minute"
    document_processing_mode: Literal["synchronous", "background"] = "synchronous"
    celery_broker_url: str = "redis://localhost:6379/1"
    celery_result_backend: str = "redis://localhost:6379/2"
    ingestion_job_timeout_seconds: int = 900
    ingestion_job_max_retries: int = 3
    jwt_issuer: str = "documind"
    jwt_audience: str = "documind-api"
    jwt_signing_key: SecretStr = SecretStr("development-only-change-me")
    access_token_minutes: int = 15
    refresh_token_days: int = 30
    auth_cookie_secure: bool = False
    auth_cookie_samesite: Literal["lax", "strict", "none"] = "lax"
    access_cookie_name: str = "documind_access"
    refresh_cookie_name: str = "documind_refresh"
    csrf_cookie_name: str = "documind_csrf"

    @field_validator("cors_origins", mode="before")
    @classmethod
    def parse_cors_origins(cls, value: object) -> object:
        if isinstance(value, str):
            raw = value.strip()
            if raw.startswith("CORS_ORIGINS="):
                raw = raw.removeprefix("CORS_ORIGINS=").strip()
            if raw.startswith("["):
                try:
                    parsed = json.loads(raw)
                    if isinstance(parsed, list):
                        return [str(origin).strip() for origin in parsed if str(origin).strip()]
                except json.JSONDecodeError:
                    pass
            return [origin.strip() for origin in raw.split(",") if origin.strip()]
        return value

    def __init__(self, **values: object) -> None:
        unset = object()
        supplied_env_file = values.pop("_env_file", unset)
        configured_env = values.get("app_env")
        environment = (
            str(configured_env)
            if configured_env is not None
            else getenv("APP_ENV", Environment.DEVELOPMENT.value)
        )
        env_file: str | None
        if supplied_env_file is unset:
            env_file = (
                ".env"
                if environment
                in {
                    Environment.DEVELOPMENT.value,
                    Environment.TESTING.value,
                }
                else None
            )
        elif supplied_env_file is not None:
            env_file = str(supplied_env_file)
        else:
            env_file = None

        super().__init__(_env_file=env_file, **values)  # type: ignore[arg-type]

    @field_validator("api_v1_prefix")
    @classmethod
    def validate_api_prefix(cls, value: str) -> str:
        if not value.startswith("/") or value.endswith("/"):
            raise ValueError("API prefix must start with '/' and not end with '/'")
        return value

    @field_validator("database_url", "redis_url", "qdrant_url")
    @classmethod
    def validate_connection_urls(cls, value: str) -> str:
        if not value or "://" not in value:
            raise ValueError("connection settings must be valid URLs")
        return value

    @model_validator(mode="after")
    def validate_environment_requirements(self) -> Settings:
        if self.llm_timeout_seconds <= 0:
            raise ValueError("LLM_TIMEOUT_SECONDS must be positive")
        if self.llm_max_retries < 0:
            raise ValueError("LLM_MAX_RETRIES cannot be negative")
        if self.rag_context_chars < 1 or self.rag_history_chars < 1:
            raise ValueError("RAG context and history limits must be positive")
        if self.qdrant_timeout_seconds <= 0:
            raise ValueError("QDRANT_TIMEOUT_SECONDS must be positive")
        if self.qdrant_max_retries < 0:
            raise ValueError("QDRANT_MAX_RETRIES cannot be negative")
        if self.embedding_dimensions < 1:
            raise ValueError("EMBEDDING_DIMENSIONS must be positive")
        if self.embedding_batch_size < 1:
            raise ValueError("EMBEDDING_BATCH_SIZE must be positive")
        if self.embedding_timeout_seconds <= 0:
            raise ValueError("EMBEDDING_TIMEOUT_SECONDS must be positive")
        if self.embedding_max_retries < 0:
            raise ValueError("EMBEDDING_MAX_RETRIES cannot be negative")
        if self.chunk_size_chars < 1:
            raise ValueError("CHUNK_SIZE_CHARS must be at least 1")
        if self.chunk_overlap_chars < 0:
            raise ValueError("CHUNK_OVERLAP_CHARS cannot be negative")
        if self.chunk_overlap_chars >= self.chunk_size_chars:
            raise ValueError("CHUNK_OVERLAP_CHARS must be smaller than CHUNK_SIZE_CHARS")
        if self.app_env not in {Environment.STAGING, Environment.PRODUCTION}:
            return self

        missing: list[str] = []
        if "*" in self.cors_origins:
            missing.append("CORS_ORIGINS (wildcards forbidden)")
        if (
            not self.database_url
            or "documind_test" in self.database_url
            or "localhost" in self.database_url
        ):
            missing.append("DATABASE_URL")
        if not self.redis_url or "localhost" in self.redis_url:
            missing.append("REDIS_URL")
        if not self.qdrant_url or "localhost" in self.qdrant_url:
            missing.append("QDRANT_URL")
        if self.jwt_signing_key.get_secret_value() == "development-only-change-me":
            missing.append("JWT_SIGNING_KEY")
        elif len(self.jwt_signing_key.get_secret_value()) < 32:
            missing.append("JWT_SIGNING_KEY (minimum 32 characters)")
        if not self.auth_cookie_secure:
            missing.append("AUTH_COOKIE_SECURE=true")
        if (
            not self.openai_api_key.get_secret_value()
            and not self.google_api_key.get_secret_value()
        ):
            missing.append("OPENAI_API_KEY or GOOGLE_API_KEY")
        if (
            self.embedding_provider.lower() == "openai"
            and not self.openai_api_key.get_secret_value()
        ):
            missing.append("OPENAI_API_KEY")
        if self.llm_provider.lower() == "openai" and not self.openai_api_key.get_secret_value():
            missing.append("OPENAI_API_KEY")
        if self.llm_provider.lower() == "gemini" and not self.google_api_key.get_secret_value():
            missing.append("GOOGLE_API_KEY")
        if missing:
            raise ValueError(
                f"Missing mandatory {self.app_env.value} settings: {', '.join(missing)}"
            )
        return self


class TestSettings(Settings):
    """Settings defaults isolated to automated test runs."""

    app_env: Environment = Environment.TESTING
    debug: bool = True
    database_url: str = "postgresql+asyncpg://documind:test@localhost:5432/documind_test"

    def __init__(self, **values: object) -> None:
        values.pop("_env_file", None)
        super().__init__(_env_file=None, **values)


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Return cached application settings."""

    return Settings()


@lru_cache(maxsize=1)
def get_test_settings() -> TestSettings:
    """Return cached settings for tests."""

    return TestSettings(_env_file=None)


settings = get_settings()
