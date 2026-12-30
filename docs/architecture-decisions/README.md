# Architecture decision records

An Architecture Decision Record (ADR) explains an important choice, why it
exists, and its trade-offs. The repository does not contain historical ADRs,
so these records are **inferred from the present implementation**, not claimed
to be original written decisions. See the [system overview](../HLD/system-overview.md)
for the current architecture.

| ADR | Decision area | Status |
| --- | --- | --- |
| [ADR-001](ADR-001-system-architecture.md) | Separate Next.js frontend and FastAPI backend with a BFF | Inferred from implementation |
| [ADR-002](ADR-002-backend-architecture.md) | Layered Python backend with domain contracts and adapters | Inferred from implementation |
| [ADR-003](ADR-003-frontend-architecture.md) | Next.js App Router and feature-oriented React code | Inferred from implementation |
| [ADR-004](ADR-004-database-design.md) | PostgreSQL metadata plus separate file/vector stores | Inferred from implementation |
| [ADR-005](ADR-005-ai-rag-architecture.md) | Retrieval-augmented generation with Qdrant and provider interfaces | Inferred from implementation |
| [ADR-006](ADR-006-authentication-security.md) | Cookie sessions, CSRF defense, and workspace-role authorization | Inferred from implementation |
| [ADR-007](ADR-007-deployment-strategy.md) | Docker Compose development and standalone containers | Inferred from implementation |

## How to read the status

**Inferred from implementation** means the source demonstrates the current
choice, but no repository history or explicit project decision was inspected to
prove who decided it or when. “Alternatives considered” are reasonable
architectural alternatives, not evidence that the team formally evaluated
them.
