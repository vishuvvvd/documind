# System overview

## Problem and users

DocuMind is a private workspace for uploading common office documents and
asking questions grounded in those documents. A user registers, creates a
workspace, uploads a file, then asks questions in a conversation.

## System context

```mermaid
flowchart LR
    User[Workspace user] --> Web[DocuMind Next.js web app]
    Web -->|same-origin BFF| API[DocuMind FastAPI]
    API --> SQL[(PostgreSQL)]
    API --> Storage[Local document storage]
    API --> Vectors[(Qdrant)]
    API --> Models[OpenAI embeddings and OpenAI/Gemini LLM]
    API --> Redis[(Redis, optional background queue)]
```

The frontend is under `frontend/`; backend implementation is under
`backend/src/documind/`. The browser never sends requests directly to an
arbitrary backend host. The request BFF is
`frontend/src/app/api/backend/[...path]/route.ts`.

## Important boundaries

- **Browser:** renders UI and can read the non-HttpOnly CSRF cookie; it does
  not receive access/refresh token values.
- **Next.js server:** protects server routes, validates the approved proxy
  route/method, and forwards cookies to the configured FastAPI service.
- **FastAPI:** validates user/session and workspace access, runs business
  logic, and accesses data/provider adapters.
- **PostgreSQL:** authoritative metadata, memberships, sessions, and messages.
- **Qdrant:** semantic vectors and chunk payloads; not the user-auth system.
- **External model APIs:** receive embedding input or prompt context from
  server-side adapters.

For request paths see [API lifecycle](../diagrams/api-request-lifecycle.md);
for design rationale see [ADRs](../architecture-decisions/README.md).
