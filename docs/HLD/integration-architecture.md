# Integration architecture

## Internal and external integrations

- The browser uses Fetch/XHR to reach Next.js on the same origin.
- The BFF uses server-side `fetch` to call FastAPI at
  `BACKEND_INTERNAL_URL`; only registered API routes/methods are forwarded.
- FastAPI uses SQLAlchemy async/asyncpg for PostgreSQL and the Qdrant client
  for vector operations.
- Embedding and LLM adapters use HTTPX and server-side provider credentials.
- Optional background ingestion uses Celery with Redis.
- OpenTelemetry data can be exported over OTLP/HTTP to a collector. The
  observability Compose stack configures Grafana, Tempo, Prometheus, Loki, and
  optional Alloy.

## Protocols and payloads

JSON is used for ordinary API requests/responses. Document upload is
`multipart/form-data`. Chat streaming is Server-Sent Events. Request IDs and
W3C trace context support correlation. OpenAPI from FastAPI is the source of
the frontend's generated API types.

## Missing or unverified

- MCP is absent; no MCP server/client/tools/resources exist.
- No production cloud, Kubernetes, or ingress integration was found.
- No frontend-to-backend credential forwarding is performed through an
  arbitrary host; the backend host is server configuration.

For details see [API design](../LLD/api-design.md),
[environment configuration](../Deployment/environment-configuration.md), and
[MCP status](../diagrams/mcp-architecture.md).
