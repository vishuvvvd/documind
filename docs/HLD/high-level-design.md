# High-level design

## Purpose

DocuMind provides workspace-scoped document upload, processing, conversation
history, and grounded question answering through a web application.

## System objectives

- Let a signed-in user create and switch between workspaces.
- Store document metadata and conversation messages durably.
- Extract supported file formats, embed passages, and retrieve source context.
- Stream answers and citations while preserving stored history.
- Keep backend/provider credentials and authorization decisions on the server.

## Functional requirements observed

Authentication/profile, workspace membership, document upload/list/status/
delete, conversation create/list/detail/message/delete, and non-streaming or
streaming chat routes exist in the FastAPI API. See the
[backend API map](../back-end-learning-notes.md#4-api-and-request-lifecycle).

## Non-functional requirements evidenced in source

- Typed request/config contracts and validation.
- Workspace-scoped data access.
- Request correlation, structured logging, metrics, tracing hooks, bounded
  provider retries, and API timeouts at the frontend boundary.
- Local Compose support and container health checks.

These are repository capabilities, not a claim of a production service-level
objective or availability guarantee.

## Component design

The Next.js App Router serves pages and a restricted BFF. FastAPI owns API
business rules. PostgreSQL stores normalized application metadata; local file
storage holds original files; Qdrant holds document vectors and payloads.
Redis/Celery supports optional background ingestion. OpenAI is the embedding
provider; the LLM factory supports OpenAI and Gemini.

There is no MCP implementation. The current architecture is shown in the
[system diagram](../diagrams/system-architecture.md).

## Security and scale notes

Access is checked against cookies and workspace membership; Qdrant queries
filter by workspace. Async database/network clients, pagination, connection
pools, and optional Celery separate blocking work. However, local upload
storage is not a distributed object store, login throttling is process-local,
and repository deployment artifacts do not define production orchestration.
See [deployment limitations](../Deployment/deployment-overview.md).
