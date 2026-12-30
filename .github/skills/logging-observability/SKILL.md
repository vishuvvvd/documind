name: logging-observability description: Implement structured logging, correlation IDs, sensitive-data redaction and optional OpenTelemetry in Next.js.
Logging and Observability
Server Logging

Use Pino.

Support:

trace
debug
info
warn
error
fatal

Use structured JSON logs in production.

Request Correlation
Accept valid incoming request IDs.
Generate IDs when absent.
Forward IDs to FastAPI.
Include IDs in error responses where appropriate.
Redaction

Redact recursively:

Cookie.
Set-Cookie.
Authorization.
Password.
Access tokens.
Refresh tokens.
CSRF tokens.
API keys.

Never log complete documents or raw LLM prompts and responses by default.

Browser Logging
Use a browser-safe logger.
Never bundle Pino server utilities.
Disable debug logging in production.
Never expose internal server exceptions.
OpenTelemetry
Use Next.js instrumentation.
Support trace propagation.
Configure exporters only when explicitly provided.
Verify actual trace export before claiming integration is complete.
Testing

Test serializers, redaction, request correlation and error handling.