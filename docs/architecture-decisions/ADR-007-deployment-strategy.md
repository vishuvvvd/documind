# ADR-007: Deployment strategy

- **Status:** Inferred from implementation; no formal decision record found.
- **Date:** Not established.

## Context and problem

Developers need a repeatable local stack and deployable frontend/backend
containers with supporting database, cache/queue, and vector services.

## Decision observed

The repository includes backend and frontend Dockerfiles and Docker Compose
services for the two applications, PostgreSQL, Redis, and Qdrant. A Compose
override in `infrastructure/observability/` adds an OTEL collector, Tempo,
Prometheus, Loki, Grafana, and optional Alloy/cAdvisor profiles. The frontend
image uses Next.js standalone output. GitHub Actions frontend/security/release
workflows currently contain placeholder jobs; no cloud or Kubernetes
configuration was verified.

## Alternatives considered

- Kubernetes or another orchestrator.
- Managed cloud services.
- Bare-metal process deployment.

These alternatives have not been proven to be formally evaluated.

## Reasons and trade-offs

Compose provides a low-friction local multi-service environment; standalone
frontend output and multi-stage images limit the runtime image. Compose is not
by itself a high-availability production platform, and production secrets,
TLS, backups, scaling, and observability must be supplied deliberately.

## Consequences

- Use Compose for repository-documented local setup.
- Do not treat localhost anonymous Grafana or development service credentials
  as production-safe.
- Production deployment remains an operator responsibility not fully specified
  by repository artifacts.

## Relevant source

- `infrastructure/docker/docker-compose.yml`
- `infrastructure/docker/docker-compose.dev.yml`
- `infrastructure/docker/docker-compose.prod.yml`
- `infrastructure/observability/docker-compose.yml`
- `backend/Dockerfile`
- `frontend/Dockerfile`
- `.github/workflows/`
