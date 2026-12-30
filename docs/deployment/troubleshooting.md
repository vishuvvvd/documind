# Deployment troubleshooting

## Frontend loads but API calls fail

1. Confirm FastAPI readiness at `/api/v1/ready`.
2. Confirm the frontend server's `BACKEND_INTERNAL_URL` resolves from where
   Next.js runs (`backend:8000` inside Compose, localhost for a host process).
3. Inspect the BFF response code and `X-Request-ID`; check frontend and backend
   logs using that ID.
4. Confirm the requested path and method are registered in
   `frontend/src/lib/api/endpoints.ts`.

## Login or database operations fail

- Confirm PostgreSQL is healthy and schema migrations have been applied.
- Confirm cookie origin/SameSite/Secure configuration matches the local or
  deployed HTTPS origin.
- Check CORS and CSRF origin configuration; do not disable checks as a
  workaround.
- Never place the JWT signing key or provider key in frontend public config.

## Upload does not become ready

- Check file type, size, and supported extension.
- Inspect document status/processing metadata and safe backend logs.
- Confirm local storage can be written and the OpenAI embedding service and
  Qdrant are reachable.
- If background mode is enabled, confirm Redis and a separately launched
  Celery worker are available; the base Compose file does not define a worker.

## Chat returns no useful answer

- Confirm the conversation and workspace IDs belong to the signed-in user's
  access scope.
- Confirm at least one document is `ready` and contains extractable text.
- Scanned image-only PDFs have no OCR path.
- Check embedding/provider connectivity, Qdrant collection dimensions, and
  model configuration without exposing keys or prompt content.
- Distinguish an empty retrieval result from an LLM/provider failure.

## Grafana shows no data

- Start the observability Compose override and confirm services with `docker
  compose ps`.
- Generate app requests after the collector is ready.
- Browser instrumentation currently has a source configuration caveat; server
  traces can be tested independently.
- Container logs require the `container-logs` profile and Alloy.
- Grafana is a viewer, not a log source; data must be exported/scraped first.

For the full local Grafana workflow see
[observability-guide.md](../observability-guide.md).
