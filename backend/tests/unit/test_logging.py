"""Unit tests for logging redaction."""

from documind.core.logging import redact_sensitive_data


def test_sensitive_log_fields_are_redacted() -> None:
    event = {
        "event": "request",
        "authorization": "Bearer secret",
        "document_content": "private document",
        "status": "ok",
    }

    redacted = redact_sensitive_data(object(), "info", event)

    assert redacted["authorization"] == "[REDACTED]"
    assert redacted["document_content"] == "[REDACTED]"
    assert redacted["status"] == "ok"
