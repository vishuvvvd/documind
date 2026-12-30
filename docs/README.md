# DocuMind documentation

DocuMind is a private document workspace with a Next.js web application and a
FastAPI backend. The browser calls approved API routes on the Next.js
same-origin backend-for-frontend (BFF); the BFF forwards those requests to
FastAPI. The backend stores workspace metadata and conversations in PostgreSQL,
uploaded files in local storage, and document embeddings in Qdrant.

This documentation describes what is present in the repository. Statements
marked **Observed**, **Inferred**, **Missing**, or **Recommendation** distinguish
implementation facts from assumptions and future guidance. Never treat a
recommendation as an existing feature.

## Start here

- **New developer:** read the [system overview](HLD/system-overview.md), then
  follow the [backend learning guide](back-end-learning-notes.md) or
  [frontend learning guide](front-end-learning-notes.md).
- **Backend learner:** fundamentals, Python used here, project map, request
  lifecycle, database, RAG, MCP status, security, and debugging are covered in
  the [backend learning guide](back-end-learning-notes.md).
- **Frontend learner:** React/Next.js, rendering, state, API/BFF, auth, forms,
  UI, routing, and debugging are covered in the
  [frontend learning guide](front-end-learning-notes.md).
- **Architecture reader:** use [HLD](HLD/README.md), [LLD](LLD/README.md),
  [diagrams](diagrams/README.md), and [architecture decisions](architecture-decisions/README.md).
- **Operations:** use [deployment](Deployment/README.md),
  [observability](observability-guide.md), and
  [troubleshooting](Deployment/troubleshooting.md).
- **Security:** start with [Security](Security/README.md).
- **Database:** start with [Database](DATABASE/README.md).

## Documentation map

| Area | Entry point | Contents |
| --- | --- | --- |
| Backend learning | [back-end-learning-notes.md](back-end-learning-notes.md) | Beginner-to-advanced backend guide, including Python, APIs, database, RAG and MCP status |
| Frontend learning | [front-end-learning-notes.md](front-end-learning-notes.md) | Next.js/React guide, state and API integration |
| High-level design | [HLD/README.md](HLD/README.md) | System context, components, data flow, integrations |
| Low-level design | [LLD/README.md](LLD/README.md) | Concrete module, service, API, and component responsibilities |
| Architecture decisions | [architecture-decisions/README.md](architecture-decisions/README.md) | Seven implementation-grounded ADRs; inferred decisions are labeled |
| Diagrams | [diagrams/README.md](diagrams/README.md) | System, frontend, backend, auth, RAG, database, deployment, and observability diagrams |
| Database | [DATABASE/README.md](DATABASE/README.md) | PostgreSQL tables, relationships, constraints, migrations, and operations |
| Deployment | [Deployment/README.md](Deployment/README.md) | Local Compose, standalone builds, configuration, monitoring, limitations |
| Security | [Security/README.md](Security/README.md) | Authentication, roles, API boundaries, data handling, and recommendations |
| Existing architecture notes | [architecture/HLD.md](architecture/HLD.md), [architecture/LLD.md](architecture/LLD.md) | Compatibility entry points linking to the expanded design |
| Observability | [observability-guide.md](observability-guide.md), [observability-local-and-production.md](observability-local-and-production.md), [start-observability.md](start-observability.md) | Existing local Grafana/Tempo/Prometheus/Loki guides, retained and cross-linked |

## Recommended reading order

### Backend learner

1. [Backend fundamentals and Python](back-end-learning-notes.md#1-backend-fundamentals)
2. [Project structure and startup](back-end-learning-notes.md#3-backend-project-structure)
3. [API request lifecycle](back-end-learning-notes.md#4-api-and-request-lifecycle)
4. [Database integration](back-end-learning-notes.md#5-database-integration)
5. [RAG pipeline](back-end-learning-notes.md#6-rag-retrieval-augmented-generation)
6. [MCP status](back-end-learning-notes.md#7-mcp-model-context-protocol)
7. [Security](Security/README.md)
8. [Run and debug](back-end-learning-notes.md#11-running-and-debugging-the-backend)

### Frontend learner

1. [Frontend fundamentals](front-end-learning-notes.md#1-frontend-fundamentals)
2. [Project structure and rendering](front-end-learning-notes.md#2-nextjs-project-structure)
3. [React fundamentals](front-end-learning-notes.md#4-react-fundamentals)
4. [State management](front-end-learning-notes.md#5-state-management)
5. [API/BFF integration](front-end-learning-notes.md#6-api-calling-and-backend-integration)
6. [Authentication](front-end-learning-notes.md#8-authentication-and-authorization)
7. [Run and debug](front-end-learning-notes.md#13-running-and-debugging-the-frontend)

## Accuracy and scope notes

- **Observed:** this repository contains two Alembic migrations and eight
  PostgreSQL tables. See [database migrations](DATABASE/migrations.md).
- **Observed:** RAG is implemented; MCP is not. A targeted search of backend and
  frontend source plus dependency manifests found no MCP implementation or MCP
  SDK/configuration. See the [MCP guide](back-end-learning-notes.md#7-mcp-model-context-protocol)
  and [MCP diagram](diagrams/mcp-architecture.md).
- **Observed:** frontend server state uses TanStack Query; there is no Redux or
  Zustand store. See [frontend state management](front-end-learning-notes.md#5-state-management).
- **Observed:** repository deployment artifacts are Docker Compose and
  Dockerfiles. The GitHub Actions frontend/security/release workflows currently
  contain placeholder jobs; no cloud or Kubernetes deployment was verified.
- **Configuration safety:** local secret files were not inspected. The
  configuration guides list variable names and safe defaults only, never local
  secret values.

## Source-of-truth references

- Backend setup and implementation notes: `backend/BACKEND_SETUP_AND_USE.md`
  and `backend/README.md`.
- Frontend package scripts and implementation: `frontend/package.json` and
  `frontend/src/`.
- Application Compose: `infrastructure/docker/docker-compose.yml`.
- Observability Compose: `infrastructure/observability/docker-compose.yml`.
