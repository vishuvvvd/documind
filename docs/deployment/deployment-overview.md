# Deployment overview

## What is actually provided

- `backend/Dockerfile`: Python 3.14 slim image, installs locked runtime
  dependencies, runs Uvicorn as a non-root user, and checks `/api/v1/ready`.
- `frontend/Dockerfile`: Node 22 multi-stage image, builds Next.js standalone
  output, and runs as a non-root user.
- `infrastructure/docker/docker-compose.yml`: frontend, backend, PostgreSQL,
  Redis, and Qdrant.
- `infrastructure/docker/docker-compose.dev.yml`: backend reload override.
- `infrastructure/docker/docker-compose.prod.yml`: backend restart policy
  override; it is not a complete production-hardening configuration.
- `infrastructure/observability/docker-compose.yml`: optional observability
  services.

## What is not established

No cloud provider configuration, Kubernetes manifests, Helm chart, ingress,
managed database, or production secret manager configuration was verified.
GitHub Actions backend CI runs Python checks; frontend CI, security, and release
workflows currently contain placeholder jobs. Treat external production
deployment as an operator-specific design task.

## Deployment topology

The browser reaches Next.js. Next.js calls FastAPI on the Compose network.
FastAPI connects to PostgreSQL, Redis, and Qdrant; provider integrations use
outbound server-side HTTP. The frontend/backend request boundary is shown in
[system architecture](../diagrams/system-architecture.md).

**Operational caution:** the base Compose file does not define a migration
service or a Celery worker service. Apply migrations and start a worker
explicitly when those capabilities are needed. Document files are stored
through the backend local-storage adapter; make storage persistent before
relying on it in a deployment.
