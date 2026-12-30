# Component architecture

| Component | Main responsibility | Implementation |
| --- | --- | --- |
| Next.js App Router | Pages, layouts, server-side session check | `frontend/src/app/` |
| Feature UI | Forms, lists, document upload, chat stream | `frontend/src/features/` |
| Query state | Cache API-backed lists/details and update after mutations | `@tanstack/react-query`, `frontend/src/components/query-provider.tsx` |
| API contract/client | Typed endpoint registry, request construction, error normalization | `frontend/src/lib/api/`, `frontend/src/types/api/` |
| BFF | Approved-path proxy, cookie/header forwarding, request correlation | `frontend/src/app/api/backend/[...path]/route.ts` |
| FastAPI routes | HTTP schemas, auth dependencies, response/stream boundary | `backend/src/documind/api/` |
| Feature services | Workspace/document domain operations | `backend/src/documind/modules/` |
| Domain contracts | Entities and repository interfaces | `backend/src/documind/domain/` |
| Persistence adapters | SQLAlchemy model translation, database session and transactions | `backend/src/documind/infrastructure/database/` and `repositories/` |
| Ingestion/RAG | Extraction, chunking, embeddings, retrieval, answer generation | `backend/src/documind/ai/` |
| Vector adapter | Qdrant collection, upsert, search and delete | `backend/src/documind/infrastructure/vector_store/qdrant/` |
| Optional worker | Celery document-ingestion task and retries | `backend/src/documind/workers/` |
| Telemetry/logging | Request IDs, structured logs, OTel and Prometheus | `backend/src/documind/observability/`, `frontend/src/lib/observability/` |

The [backend diagram](../diagrams/backend-architecture.md) represents
responsibility boundaries. Some endpoints wire their adapters directly; the
repository does not use one universal dependency-injection container.

**Missing:** no MCP component or tool invocation boundary exists.
