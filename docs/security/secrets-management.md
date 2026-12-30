# Secrets management

## Configuration boundary

Backend secrets are read by server-side Pydantic settings. Examples of secret
variable names include provider API keys, Qdrant API key, and JWT signing key.
Frontend `BACKEND_INTERNAL_URL` is server-only. `NEXT_PUBLIC_` values are
publicly shipped and must not contain a credential.

## Development and production

The backend may load a development/testing `.env` file; production/staging
configuration validates that critical credentials and secure-cookie settings
are present. The checked-in Compose file references a backend example
environment file. This documentation does not inspect any local `.env` or
secret values.

In production, inject secrets through the deployment platform or a dedicated
secret manager. Avoid building private credentials into images, source,
browser bundles, command histories, or logs. Rotate keys if they are exposed.

## Important settings

- A non-default, strong `JWT_SIGNING_KEY` is required for production.
- Provider API keys must exist only in backend/server processes.
- `BACKEND_INTERNAL_URL` must be reachable from the Next.js runtime and must
  not be controlled by request input.
- `OTEL_EXPORTER_OTLP_ENDPOINT` is server-side; browser telemetry uses a
  same-origin proxy and must not reveal a private collector endpoint.
- Production cookies require secure transport; configure HTTPS and
  `AUTH_COOKIE_SECURE=true`.

Never include real values in documentation, screenshots, telemetry attributes,
or support logs.
