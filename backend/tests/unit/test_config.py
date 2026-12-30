"""Unit tests for application settings."""

from pydantic import SecretStr, ValidationError

from documind.core.config import (
    Environment,
    Settings,
    get_settings,
    get_test_settings,
)


def test_default_settings() -> None:
    settings = Settings(_env_file=None)

    assert settings.app_name == "DocuMind"
    assert settings.app_env == Environment.DEVELOPMENT
    assert settings.api_v1_prefix == "/api/v1"
    assert settings.database_url.startswith("postgresql+asyncpg://")


def test_missing_mandatory_production_settings() -> None:
    try:
        Settings(app_env="production", _env_file=None)
    except ValidationError as exc:
        assert "Missing mandatory production settings" in str(exc)
    else:
        raise AssertionError("Production settings accepted missing mandatory values")


def test_environment_overrides(monkeypatch) -> None:
    monkeypatch.setenv("APP_NAME", "Test DocuMind")
    monkeypatch.setenv("APP_ENV", "testing")
    monkeypatch.setenv("DEBUG", "true")
    monkeypatch.setenv("OPENAI_API_KEY", "test-secret")
    monkeypatch.setenv(
        "CORS_ORIGINS",
        '["http://localhost:3000","https://app.example.com"]',
    )
    get_settings.cache_clear()

    settings = get_settings()

    assert settings.app_name == "Test DocuMind"
    assert settings.app_env == Environment.TESTING
    assert settings.debug is True
    assert settings.openai_api_key.get_secret_value() == "test-secret"
    assert settings.cors_origins == [
        "http://localhost:3000",
        "https://app.example.com",
    ]


def test_invalid_configuration() -> None:
    try:
        Settings(app_env="invalid", _env_file=None)
    except ValidationError:
        pass
    else:
        raise AssertionError("Invalid environment accepted")

    try:
        Settings(api_v1_prefix="api/v1", _env_file=None)
    except ValidationError:
        pass
    else:
        raise AssertionError("Invalid API prefix accepted")


def test_secret_masking() -> None:
    secret = SecretStr("super-secret")
    settings = Settings(openai_api_key=secret, _env_file=None)

    assert "**********" in repr(settings)
    assert "super-secret" not in repr(settings)


def test_telemetry_sampling_and_export_interval_validation() -> None:
    settings = Settings(
        otel_traces_sample_rate=0.25,
        otel_metrics_export_interval_ms=5_000,
        _env_file=None,
    )

    assert settings.otel_traces_sample_rate == 0.25
    assert settings.otel_metrics_export_interval_ms == 5_000

    try:
        Settings(otel_traces_sample_rate=1.5, _env_file=None)
    except ValidationError:
        pass
    else:
        raise AssertionError("Out-of-range trace sampling rate accepted")


def test_separate_test_configuration() -> None:
    settings = get_test_settings()

    assert settings.app_env == Environment.TESTING
    assert settings.debug is True
    assert "_test" in settings.database_url
