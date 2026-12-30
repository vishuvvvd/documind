# DocuMind observability guide

This guide starts the local observability stack and shows where to find
application traces, metrics, and logs. The stack is opt-in and does not change
the application API or user workflows.

## What is connected

```text
Browser API spans and Web Vitals
        │ W3C trace context
        ▼
Next.js BFF ── OTLP/HTTP ──► OpenTelemetry Collector ──► Tempo (traces)
        ▲                             │
        │                             └── Prometheus exporter ──► Prometheus
        │
FastAPI ────── OTLP/HTTP ─────────────┘
   │
   └── /metrics ───────────────────────────────────────────────► Prometheus

Next.js and FastAPI container stdout ──► Alloy ──► Loki
Prometheus, Tempo, and Loki ────────────────────► Grafana
```

Browser telemetry uses a same-origin Next.js route. The browser never receives
the collector address. API routes are recorded from the centralized endpoint
registry, not from concrete URLs containing conversation or document IDs.

## Start locally

From the repository root, start the application and observability services:

```sh
docker compose --env-file /dev/null -p documind \
  -f infrastructure/docker/docker-compose.yml \
  -f infrastructure/observability/docker-compose.yml \
  up --build -d
```

The observability Compose file is an override for the application Compose file;
use both files and the same project name. The override enables browser and
server telemetry at build/runtime and points the backend at the local
collector. **Current source caveat:** `parseClientEnvironment()` in
`frontend/src/lib/env/schema.ts` currently omits the public OTEL values when it
calls `safeParse()`. As a result, browser `OTEL_ENABLED` resolves to `false`
and browser instrumentation does not initialize even when this Compose
override sets the public flag. Server-side frontend and backend telemetry use
separate configuration paths and can still be verified independently.

Open:

| Service | Address |
| --- | --- |
| Grafana | <http://localhost:3001> |
| Prometheus | <http://localhost:9090> |
| FastAPI metrics | <http://localhost:8000/metrics> |

Grafana is provisioned with Prometheus, Loki, and Tempo. Its anonymous access is
read-only and the port is bound to localhost. The collector's OTLP ports are
also bound only to localhost; Loki and Tempo are available only inside the
Compose network.

To collect container stdout in Loki, opt in to the Docker-log profile:

```sh
docker compose --env-file /dev/null -p documind \
  -f infrastructure/docker/docker-compose.yml \
  -f infrastructure/observability/docker-compose.yml \
  --profile container-logs up --build -d
```

Alloy needs access to the Docker socket to read the selected DocuMind
containers. Access to that socket is effectively host-level access. Enable this
profile only on a trusted local machine and do not expose Alloy's socket or
ports to a network.

On Linux only, container resource metrics are available with the
`container-metrics` profile:

```sh
docker compose --env-file /dev/null -p documind \
  -f infrastructure/docker/docker-compose.yml \
  -f infrastructure/observability/docker-compose.yml \
  --profile container-metrics up --build -d
```

cAdvisor needs privileged host visibility. Do not enable it on a shared or
production host without reviewing its permissions. macOS users can use Docker
Desktop's built-in container resource view instead.

## Find a trace, metric, or log

1. Use DocuMind normally to sign in, open a conversation, and make an API
   request. Browser tracing must be enabled at build time; the Compose override
   does this.
2. In Grafana, open **Explore** and select **Tempo**. Search for service
   `documind-web` or `documind-backend`. A browser API request should show a
   browser span, a Next.js BFF span, a Next.js-to-backend client span, and a
   FastAPI server span with the same trace ID.
3. Select **Prometheus** in Explore. Useful backend series include
   `documind_http_requests_total`,
   `documind_http_request_duration_seconds`, and
   `documind_http_active_requests`. OpenTelemetry browser/server metrics are
   exported through the collector's Prometheus endpoint as well.
4. When the `container-logs` profile is running, select **Loki** and try
   `{job="documind"} |= "trace_id"`. Search for a trace ID to correlate log
   lines with a Tempo trace. Trace IDs are structured metadata, not indexed
   labels.

When browser instrumentation is initialized, it records CLS, FCP, INP, LCP,
and TTFB, API request duration/outcome, and counts of uncaught JavaScript
errors and unhandled promise rejections. In the current source the public
enable flag is discarded by the client environment parser, so browser
instrumentation remains disabled until that is corrected. Error messages,
request/response bodies, prompts, cookies, and tokens are not added to browser
telemetry.

## Stop and clean up

Stop containers but retain local telemetry data:

```sh
docker compose --env-file /dev/null -p documind \
  -f infrastructure/docker/docker-compose.yml \
  -f infrastructure/observability/docker-compose.yml down
```

To also delete the observability and application data volumes, add `-v`.
That removes stored traces, logs, metrics, PostgreSQL data, and Qdrant data;
use it only when that data is no longer needed.

## Configuration

The relevant variables are documented in the checked-in
`backend/.env.example`, `frontend/.env.example`, and
`frontend/.env.production.example` files. Do not commit local credentials or
copy them into telemetry attributes.

- `OTEL_EXPORTER_OTLP_ENDPOINT` is server-only and is the base URL of an
  OTLP/HTTP collector, such as `http://otel-collector:4318`. The application
  adds `/v1/traces` and `/v1/metrics`.
- `OTEL_TRACES_SAMPLE_RATE` controls root trace sampling from `0` to `1`.
  Parent-based sampling preserves an incoming sampled trace decision.
- `OTEL_METRICS_EXPORT_INTERVAL_MS` controls periodic metric export.
- `NEXT_PUBLIC_OTEL_ENABLED` enables browser instrumentation. It is public and
  must be set at frontend build time.
- `NEXT_PUBLIC_OTEL_TRACES_SAMPLE_RATE` controls browser root sampling.

With telemetry disabled or the collector unavailable, API requests and
application workflows continue normally. Export failures are visible in
server logs and telemetry is retried or dropped by the SDK.
