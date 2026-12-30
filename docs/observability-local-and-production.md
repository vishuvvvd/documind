# Local and production observability

## Local Compose deployment

The repository's supported deployment artifacts are Docker Compose files under
`infrastructure/docker/`. No Kubernetes manifests, Helm chart, or other
production orchestrator are present. The local stack is provided under
`infrastructure/observability/` and should be started with the application
Compose file, as shown in the [observability guide](./observability-guide.md).

The local stack uses:

- OpenTelemetry Collector for OTLP/HTTP ingestion.
- Tempo for traces, Prometheus for metrics, and Loki for logs.
- Grafana with provisioned data sources.
- Alloy for optional container-log collection.
- cAdvisor for optional container metrics on Linux.

Telemetry stores use named volumes. Their retention is intentionally local and
short: Prometheus retains 15 days and Tempo retains 48 hours. Loki's local
filesystem storage is for development, not long-term retention or high
availability.

The app-facing collector endpoint is on the internal Compose network. Host
ports for Grafana, Prometheus, and OTLP are bound to `127.0.0.1`; the collector
does not expose its Prometheus exporter or health endpoint on the host. Loki
and Tempo have no published host ports.

## Application telemetry behavior

### Trace propagation

The browser creates spans for centralized API calls and injects W3C
`traceparent`/`tracestate` headers into same-origin BFF requests. The BFF
extracts those headers, creates a server span, and injects its child context
into the FastAPI request. FastAPI's OpenTelemetry instrumentation continues the
trace. HTTPX, SQLAlchemy, and Celery instrumentors cover AI/vector-store calls,
database operations, and background ingestion tasks.

Span attributes use route templates and HTTP status/method metadata. HTTPX
instrumentation redacts URL credentials and query parameters. Request and
response bodies, prompts, cookies, authorization headers, and document contents
are not captured. Avoid adding user IDs, document IDs, or other unbounded values
as metric labels.

### Logs

Backend structlog events include the active trace ID, span ID, and sampling
flag. The local Compose override selects JSON rendering for backend logs.
Frontend server logs already use JSON and include active trace/span context.
Alloy can forward only containers whose Docker names match the DocuMind
project. Trace IDs are kept as Loki structured metadata rather than indexed
labels.

### Metrics

FastAPI's Prometheus endpoint reports request count, duration, and active
requests using the matched route template (not the raw URL). Existing ingestion
and RAG metrics remain available. OpenTelemetry metrics are intended to be exported periodically from the
browser, Next.js server, backend, and worker to the collector. **Current source
caveat:** the browser environment parser currently drops the public telemetry
enable/sample-rate values, so browser initialization is disabled even when a
flag is supplied. Next.js server, backend, and worker telemetry use separate
server-side configuration. Browser metrics, when that parser behavior is
corrected, include API outcomes/durations, core Web Vitals, and uncaught
JavaScript error counts.

Sampling and exporter settings are validated by application configuration.
The OTLP endpoint is server-only. Only the intended browser enable flag and sampling rate use `NEXT_PUBLIC_`
variables; those values are intentionally non-secret. Changing public build
values requires rebuilding the frontend image. The current client parser
caveat above means those values do not presently enable browser instrumentation.

## Production deployment guidance

The repository does not define a production observability deployment, so the
local Compose topology must not be treated as a production-ready service
platform. For a production deployment:

1. Operate an authenticated, TLS-protected collector on a private network, or
   use a managed OTLP endpoint. Configure the backend and Next.js server with
   its base OTLP/HTTP endpoint. Keep this endpoint out of all `NEXT_PUBLIC_`
   variables.
2. Build the frontend with `NEXT_PUBLIC_OTEL_ENABLED=true` only when the
   same-origin telemetry proxy is intended to be used. The proxy accepts only
   traces/metrics, checks the configured app origin and content type, caps
   payloads at 2 MiB, uses a fixed collector destination, and times out
   upstream calls. It does not forward cookies or authorization headers.
3. Put collector, trace, metric, and log stores behind private networking,
   authentication, TLS, access control, monitored retention, and backups.
   Never publish an unauthenticated collector, Prometheus, Loki, Tempo, or
   Grafana service to the public internet.
4. Set trace sampling for expected traffic and storage capacity. Keep metric
   dimensions bounded to methods, route templates, status/outcome categories,
   and other finite values.
5. Forward application logs through an approved log agent or platform logging
   system. Do not mount the Docker socket or host root into a production
   collector merely to collect logs or container metrics.
6. Verify trace continuity through the real ingress, BFF, API, database, and
   background-worker paths. Ingress proxies must preserve W3C trace headers.

The provided Grafana configuration enables anonymous read-only access and
binds the UI to localhost for local development. Replace that setup with
authenticated access before any remote deployment. Alloy's optional Docker
socket integration and cAdvisor's privileged host access are local
development conveniences only.

## Failure isolation and validation

Exporters run independently of application responses. The browser telemetry
route returns generic failures rather than collector details; a telemetry
outage must not be interpreted as an API failure. Backend and frontend API
error handling, auth cookies, CSRF headers, request IDs, multipart uploads,
and SSE bodies remain governed by their existing application paths.

For local verification, check the services with `docker compose ps`, open
Grafana Explore, and make an ordinary API request. Confirm that a single trace
contains browser/BFF/backend spans, that `/metrics` has only templated route
labels, and that logs can be found by trace ID when Alloy is enabled. Repeat
with the collector stopped: the application should remain usable while
server-side telemetry export warnings indicate the failure.
