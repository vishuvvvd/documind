# Security documentation

Security decisions are enforced by the backend; frontend checks improve
usability but do not grant access. This section separates controls found in
source from recommendations for deployment.

| Topic | Document |
| --- | --- |
| Summary and trust boundaries | [Security overview](security-overview.md) |
| Cookie and token flow | [Authentication](authentication.md) |
| Workspace roles | [Authorization](authorization.md) |
| BFF, CSRF, CORS, input and rate limits | [API security](api-security.md) |
| Files, database, vectors, logs, and AI data | [Data security](data-security.md) |
| Private configuration | [Secrets management](secrets-management.md) |
| Checklist and production recommendations | [Security best practices](security-best-practices.md) |

For implementation walkthroughs see the
[backend security chapter](../back-end-learning-notes.md#9-authentication-and-security)
and [frontend authentication chapter](../front-end-learning-notes.md#8-authentication-and-authorization).

## Summary labels

- **Implemented** means a control exists in inspected source.
- **Recommendation** means operational guidance, not an existing guarantee.
- **Not verified** means the source reviewed does not establish the control.
