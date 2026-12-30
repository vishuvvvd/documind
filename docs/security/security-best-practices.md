# Security best practices

## Implemented today

- [x] Argon2 password hashing.
- [x] Signed short-lived access JWT with issuer/audience/time validation.
- [x] Hashed refresh-token persistence, rotation, reuse detection, and family
  revocation.
- [x] HttpOnly access/refresh cookies and CSRF token/header check for
  cookie-authenticated mutations.
- [x] Workspace membership and role checks.
- [x] Workspace-filtered relational document/conversation access and Qdrant
  retrieval.
- [x] Restricted BFF path/method registry and fixed server-side target origin.
- [x] Request validation and document size/type/signature checks.
- [x] Generic unexpected API error output and selected log redaction.
- [x] Sanitized assistant Markdown rendering.

## Recommendations before production

- [ ] Use HTTPS, secure cookies, exact CORS/CSRF origins, and a strong
  separately managed signing key.
- [ ] Replace process-local login throttling with shared rate limiting for
  multiple backend replicas.
- [ ] Persist user-uploaded files in a durable, access-controlled storage
  service; test coordinated deletion with PostgreSQL and Qdrant.
- [ ] Apply database least privilege, network isolation, encrypted backups, and
  tested recovery procedures for all stores.
- [ ] Define data retention/deletion for chat, uploaded content, vectors,
  logs, and external AI providers.
- [ ] Review forwarded-header trust, container ports, Docker socket, and
  privileged cAdvisor permissions.
- [ ] Add CI security scanning/deployment checks; existing security workflow
  is currently a placeholder.
- [ ] Monitor authentication, authorization failures, provider errors, and
  unusual upload rates without logging sensitive contents.
- [ ] Threat-model prompt injection and untrusted documents before introducing
  tools/actions.
- [ ] If MCP is ever introduced, allowlist tools, validate schemas and
  workspace scope on every call, and require explicit authorization.

This checklist is operational guidance, not a claim that the unchecked items
are already implemented.
