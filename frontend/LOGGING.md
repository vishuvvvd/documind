# Logging and observability

## Local development

Set `LOG_LEVEL` in `.env.local` to `trace`, `debug`, `info`, `warn`, `error`, or `fatal`.
Development logs use a readable Pino console transport.

Start the frontend and inspect logs from the terminal:

```bash
npm run dev
```

Production logs are structured JSON. Configure a log collector to receive stdout/stderr,
and filter or search using fields such as `requestId`, `traceId`, `route`, `method`,
`status`, `durationMs`, `event`, and `error.name`.

## Request correlation

Correlate a Next.js request with FastAPI using the same `X-Request-ID` header.
The server logger accepts a valid incoming ID or generates a UUID when none exists.
Use `createForwardHeaders` before making a FastAPI request so the ID is forwarded.

## OpenTelemetry

OpenTelemetry is initialized only through `src/instrumentation.ts` and only when
`OTEL_EXPORTER_OTLP_ENDPOINT` is configured.

```env
OTEL_SERVICE_NAME=documind-web
OTEL_EXPORTER_OTLP_ENDPOINT=http://otel-collector:4318/v1/traces
```

Before treating tracing as fully operational:

1. Send a request through Next.js.
2. Confirm a `traceId` appears in Next.js logs.
3. Confirm spans arrive at the configured OTLP collector.
4. Confirm FastAPI receives and propagates trace context and `X-Request-ID`.

This repository configures optional trace export. It does not claim export is operational
until an exporter and collector are verified.

## Sensitive data

The redaction utilities recursively remove cookies, authorization values, CSRF tokens,
passwords, access/refresh tokens, API keys, document content, and raw LLM prompts or
responses. Browser logs never include Pino and do not emit debug logs in production.
