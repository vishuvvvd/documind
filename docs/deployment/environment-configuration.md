# Environment configuration

This page names configuration inputs without revealing any local secret values.
The backend validates settings with Pydantic Settings in
`backend/src/documind/core/config.py`; the frontend validates values in
`frontend/src/lib/env/schema.ts`.

## Backend variable groups

Exact values/defaults should be chosen for the environment; never use a
development default in production.

| Purpose | Variable names visible in backend settings |
| --- | --- |
| Runtime/logging/API | `APP_NAME`, `APP_ENV`, `DEBUG`, `LOG_LEVEL`, `LOG_FORMAT`, `API_V1_PREFIX` |
| PostgreSQL | `DATABASE_URL`, `DATABASE_POOL_SIZE`, `DATABASE_MAX_OVERFLOW`, `DATABASE_POOL_RECYCLE` |
| Redis/Celery | `REDIS_URL`, `CELERY_BROKER_URL`, `CELERY_RESULT_BACKEND` |
| Qdrant | `QDRANT_URL`, `QDRANT_COLLECTION`, `QDRANT_API_KEY`, `QDRANT_TIMEOUT_SECONDS`, `QDRANT_MAX_RETRIES` |
| Files and ingestion | `LOCAL_STORAGE_PATH`, `DOCUMENT_UPLOAD_MAX_BYTES`, `DOCUMENT_PROCESSING_MODE`, `CHUNK_SIZE_CHARS`, `CHUNK_OVERLAP_CHARS` |
| Embeddings | `EMBEDDING_PROVIDER`, `EMBEDDING_MODEL`, `EMBEDDING_DIMENSIONS`, `EMBEDDING_BATCH_SIZE`, `EMBEDDING_TIMEOUT_SECONDS`, `EMBEDDING_MAX_RETRIES` |
| LLM | `LLM_PROVIDER`, `LLM_MODEL`, `LLM_TIMEOUT_SECONDS`, `LLM_MAX_RETRIES`, `LLM_MAX_OUTPUT_TOKENS`, `RAG_CONTEXT_CHARS`, `RAG_HISTORY_CHARS`, `RAG_RETRIEVAL_LIMIT` |
| Provider credentials | `OPENAI_API_KEY`, `GOOGLE_API_KEY` |
| Authentication | `JWT_ISSUER`, `JWT_AUDIENCE`, `JWT_SIGNING_KEY`, `ACCESS_TOKEN_MINUTES`, `REFRESH_TOKEN_DAYS`, `AUTH_COOKIE_SECURE`, `AUTH_COOKIE_SAMESITE`, cookie-name settings |
| CORS/rate limits | `CORS_ORIGINS`, `RATE_LIMIT_AUTH`, `RATE_LIMIT_GENERAL` |
| Observability | `OTEL_SERVICE_NAME`, `OTEL_EXPORTER_OTLP_ENDPOINT`, `OTEL_TRACES_SAMPLE_RATE`, `OTEL_METRICS_EXPORT_INTERVAL_MS`, `METRICS_ENABLED`, Langfuse settings |
| Background tasks | `INGESTION_JOB_TIMEOUT_SECONDS`, `INGESTION_JOB_MAX_RETRIES` |

Backend development/testing can load `.env`; production/staging settings
disable that file path and validate required service URLs, cookie security,
signing key, and provider configuration. The implementation reads process
environment variables; use a secret manager or deployment platform to inject
secret values.

## Frontend variable groups

| Variable | Scope |
| --- | --- |
| `NEXT_PUBLIC_APP_URL` | Public website origin |
| `BACKEND_INTERNAL_URL` | Server-only internal FastAPI origin |
| `APP_ENV`, `NODE_ENV`, `LOG_LEVEL` | Environment and logging |
| `OTEL_SERVICE_NAME`, `OTEL_EXPORTER_OTLP_ENDPOINT`, `OTEL_TRACES_SAMPLE_RATE`, `OTEL_METRICS_EXPORT_INTERVAL_MS` | Server telemetry |
| `NEXT_PUBLIC_OTEL_ENABLED`, `NEXT_PUBLIC_OTEL_TRACES_SAMPLE_RATE` | Intended public browser telemetry options |

The development defaults in the frontend schema use localhost. Production
requires valid website and backend URLs. `NEXT_PUBLIC_` means the value may
be bundled into client code; it is not a secret prefix.

## Configuration caveat

In the current source, `parseClientEnvironment()` declares the public telemetry
inputs but its `safeParse()` invocation passes only the app URL and app
environment. Consequently `clientEnv.OTEL_ENABLED` currently resolves to
`false` and the client sampling value to its default, regardless of supplied
public telemetry values. The server-side instrumentation path is separate.
This is documented as an implementation observation; this documentation task
does not alter source.

Do not open or copy actual local `.env` files to read this guide. For tracing
setup, see [monitoring and logging](monitoring-and-logging.md).
