# Monitoring and logging

## Application signals

- Backend structlog events include request and active trace context; production
  can render JSON. Sensitive keys are redacted.
- Frontend server logging uses Pino and safe serialization. Browser logging
  suppresses lower-level messages in production and redacts known sensitive
  values.
- FastAPI exposes Prometheus metrics at `/metrics` when metrics are enabled.
- OpenTelemetry instrumentation can export traces and metrics over OTLP/HTTP.
- Browser instrumentation includes Web Vitals and API request/error metrics
  when enabled; see the client configuration caveat below.
- Optional Alloy collects matching container stdout into Loki.

## Local observability stack

Start the app and observability stack using both Compose files:

```bash
docker compose --env-file /dev/null -p documind \
  -f infrastructure/docker/docker-compose.yml \
  -f infrastructure/observability/docker-compose.yml \
  up --build -d
```

To collect container logs, enable the `container-logs` profile. For step-by-step
Grafana Explore use, see [observability-guide.md](../observability-guide.md).

## Important browser telemetry caveat

The current `parseClientEnvironment()` implementation discards the supplied
public OTEL enable/sample-rate values when it calls `safeParse()`. The
resulting `clientEnv.OTEL_ENABLED` is therefore false, so browser
instrumentation will not initialize even if the Compose build/runtime config
sets the flag. Server-side frontend and backend telemetry use separate
configuration paths. Confirm the implementation is fixed and verified before
expecting browser spans/metrics in Tempo or Prometheus.

## Safe correlation

Use `X-Request-ID` to search frontend/BFF and backend logs. Use the trace ID to
find spans in Tempo and correlate structured logs. Do not log cookies,
authorization values, provider credentials, prompts, or document content.

## Production warning

The provided Grafana setup uses local anonymous viewer access; the collector
and stores are a development topology. Production requires authenticated,
TLS-protected, private telemetry endpoints, deliberate retention, access
controls, and independent backups.
