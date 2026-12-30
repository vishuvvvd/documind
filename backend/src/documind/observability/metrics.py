"""Prometheus application metrics."""

from prometheus_client import Counter, Gauge, Histogram

HTTP_REQUESTS = Counter(
    "documind_http_requests_total",
    "HTTP requests",
    ["method", "route", "status"],
)
HTTP_REQUEST_DURATION = Histogram(
    "documind_http_request_duration_seconds",
    "HTTP request duration",
    ["method", "route", "status"],
)
HTTP_ACTIVE_REQUESTS = Gauge(
    "documind_http_active_requests",
    "Number of HTTP requests currently being processed",
)
INGESTION_JOBS = Counter(
    "documind_ingestion_jobs_total",
    "Document ingestion jobs",
    ["status"],
)
RAG_REQUESTS = Counter(
    "documind_rag_requests_total",
    "RAG answer requests",
    ["status", "provider"],
)
LLM_TOKENS = Counter(
    "documind_llm_tokens_total",
    "LLM token usage",
    ["provider", "model", "kind"],
)
