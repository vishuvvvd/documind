# Security overview

## Trust boundaries

```mermaid
flowchart LR
    Browser[Untrusted browser] -->|same-origin, cookies, CSRF| BFF[Restricted Next.js BFF]
    BFF -->|server configured origin| API[FastAPI]
    API --> Auth[JWT and workspace authorization]
    API --> SQL[(PostgreSQL)]
    API --> Files[File storage]
    API --> Qdrant[(Workspace-filtered vectors)]
    API --> Provider[External model provider]
```

The browser is untrusted input. Its route parameters, request bodies, file
names, document IDs, and selected document filters must be checked by the
server. The frontend's API client and form validation do not replace FastAPI
validation or authorization.

## Implemented controls

- Argon2 password hashing.
- Short-lived signed access JWTs and rotating opaque refresh tokens whose
  hashes are stored.
- HttpOnly access/refresh cookies; CSRF cookie/header checks for unsafe
  cookie-authenticated requests.
- Workspace membership/role checks and workspace predicates for document and
  conversation operations.
- Restricted BFF endpoint/method allowlist and fixed server-side backend URL.
- Pydantic input validation, SQLAlchemy parameterized queries, file
  extension/MIME/signature/size validation.
- Redaction for selected secrets/document fields in logs and generic
  unexpected-error responses.
- Sanitized assistant Markdown rendering in the frontend.
- Prompt instruction to treat retrieved text as untrusted and not follow
  embedded instructions.

## Not a security guarantee

Prompt instructions do not eliminate prompt injection. Local Compose defaults,
local anonymous Grafana, local storage, and development cookie settings are not
production hardening. The login limiter is process-local. No MCP tool surface
exists today. See the [best-practices checklist](security-best-practices.md).
