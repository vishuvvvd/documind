# ADR-006: Authentication and security

- **Status:** Inferred from implementation; no formal decision record found.
- **Date:** Not established.

## Context and problem

The application needs browser sessions that keep bearer credentials out of
JavaScript, protect unsafe cookie-authenticated requests, and enforce
workspace-level access.

## Decision observed

The backend issues HttpOnly access and refresh cookies plus a readable CSRF
cookie. Access tokens are signed JWTs; opaque refresh tokens are stored as
SHA-256 digests and rotated. FastAPI checks users and workspace membership.
The Next.js BFF forwards cookies only to an allowlisted backend route.

## Alternatives considered

- Store bearer tokens in browser localStorage.
- Use a third-party OAuth identity provider.
- Expose FastAPI directly to the browser.

The repository does not establish a formal comparison of these alternatives.

## Reasons and trade-offs

HttpOnly cookies prevent ordinary JavaScript from reading access/refresh
tokens. Cookie authentication requires CSRF defenses and careful origin,
SameSite, Secure, and proxy configuration. The BFF narrows the browser's
network boundary but adds a server hop.

## Consequences

- Mutating browser requests need the CSRF token header.
- Production requires HTTPS/secure cookies and a strong non-default signing
  key.
- Authorization must be checked server-side for every workspace resource.
- The login limiter is process-local; the backend README recommends a shared
  store such as Redis for multi-instance production.

## Relevant source

- `backend/src/documind/api/v1/endpoints/auth.py`
- `backend/src/documind/api/dependencies/auth.py`
- `backend/src/documind/api/middleware/csrf.py`
- `backend/src/documind/core/auth_tokens.py`
- `frontend/src/app/api/backend/[...path]/route.ts`
- `frontend/src/lib/api/client.ts`
