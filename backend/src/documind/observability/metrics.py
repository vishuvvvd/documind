"""Prometheus application metrics."""

from prometheus_client import Counter, Histogram

HTTP_REQUESTS = Counter(
    "documind_http_requests_total",
    "HTTP requests",
    ["method", "path", "status"],
)
HTTP_REQUEST_DURATION = Histogram(
    "documind_http_request_duration_seconds",
    "HTTP request duration",
    ["method", "path"],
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
