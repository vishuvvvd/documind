"""Unit tests for logging redaction."""

from opentelemetry import trace
from opentelemetry.trace import NonRecordingSpan, SpanContext, TraceFlags, TraceState

from documind.core.logging import add_trace_context, redact_sensitive_data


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


def test_trace_context_adds_trace_and_span_ids_to_log_events() -> None:
    span = NonRecordingSpan(
        SpanContext(
            trace_id=0x1234567890ABCDEF1234567890ABCDEF,
            span_id=0x1234567890ABCDEF,
            is_remote=False,
            trace_flags=TraceFlags.SAMPLED,
            trace_state=TraceState(),
        )
    )
    event = {"event": "request"}

    with trace.use_span(span):
        correlated = add_trace_context(object(), "info", event)

    assert correlated["trace_id"] == "1234567890abcdef1234567890abcdef"
    assert correlated["span_id"] == "1234567890abcdef"
    assert correlated["trace_sampled"] is True
