# ADR-001: System architecture

- **Status:** Inferred from implementation; no formal decision record found.
- **Date:** Not established by the repository evidence reviewed.

## Context and problem

DocuMind needs a browser UI and a server that can securely store workspaces,
documents, sessions, and conversations while keeping provider credentials
private.

## Decision observed

The repository has separate `frontend/` (Next.js) and `backend/` (FastAPI)
applications. Browser API calls go to a Next.js same-origin BFF route; the BFF
forwards only approved paths and methods to FastAPI. The backend accesses
PostgreSQL, local file storage, Qdrant, and configured AI providers.

## Alternatives considered

- A single full-stack application with one runtime.
- Browser requests directly to FastAPI.
- Separate frontend/backend services with an unrestricted reverse proxy.

These are comparison points, not verified historical proposals.

## Reasons and trade-offs

The BFF centralizes the browser boundary, preserves cookies, limits proxy paths,
and hides the internal backend URL. Separate applications let the UI and API
be built and deployed independently. Costs include maintaining two app
toolchains and an additional network hop.

## Consequences

- The browser must use `/api/backend/v1/...`, not the internal API address.
- The endpoint registry and BFF allowlist must remain consistent with FastAPI
  OpenAPI.
- Server-to-server networking and the BFF's runtime URL must be configured per
  deployment.

## Relevant source

- `frontend/src/app/api/backend/[...path]/route.ts`
- `frontend/src/lib/api/endpoints.ts`
- `frontend/src/lib/api/server-client.ts`
- `backend/src/documind/main.py`
- `infrastructure/docker/docker-compose.yml`
