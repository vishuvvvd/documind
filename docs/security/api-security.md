# API security

## BFF path restriction

`frontend/src/app/api/backend/[...path]/route.ts` accepts only `/v1/...`
paths that match the endpoint registry and only methods declared for that
route. The destination origin comes from server-only
`BACKEND_INTERNAL_URL`; clients cannot choose a host. The BFF forwards a
selected header list and does not forward arbitrary host headers.

## CSRF and CORS

FastAPI `CSRFMiddleware` checks allowed origins for unsafe methods. Login and
registration are explicit no-CSRF paths. For cookie-authenticated unsafe
requests, the readable CSRF cookie must match `X-CSRF-Token` using a
constant-time comparison. Bearer-authenticated unsafe requests bypass this
cookie CSRF check. CORS allows configured origins and credentials.

Origin/CORS/CSRF configuration must match the browser origin. Do not resolve a
local mismatch by permitting all origins in production.

## Input, query, and upload validation

- FastAPI uses Pydantic schemas, typed path/query parameters, and size limits.
- SQLAlchemy expression APIs bind user values; avoid interpolating untrusted
  values into SQL strings.
- Document uploads check size, filename separators, extension/MIME pairing,
  PDF signature, DOCX ZIP contents, and UTF-8 text/no NUL bytes.
- The frontend validates early for usability, but server validation is
  authoritative.
- The browser API client encodes path parameters/query strings; the BFF checks
  the resulting route against an allowlist.

## Rate limits and errors

SlowAPI configures a default general request limit. A separate login limiter is
in-process and keyed from client address/email; it is not shared between
multiple replicas. Error handlers return stable codes and hide unexpected
exception details from API callers.

## Recommendations

- Put an authenticated TLS reverse proxy in front of production services.
- Configure trusted proxy IPs narrowly; review forwarded-header handling.
- Use shared rate-limit storage when running multiple backend instances.
- Apply request body and provider timeouts appropriate to workload.
- Review error responses and logs to prevent internal data exposure.
