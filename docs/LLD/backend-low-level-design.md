# Backend low-level design

## API composition and startup

`backend/src/documind/main.py:create_app()` loads settings, configures
logging/tracing, metrics, rate limiting, CORS, CSRF, request-ID middleware,
exception handlers, and the top-level router. `api/router.py` mounts the
versioned router; `api/v1/router.py` includes endpoint routers.
`core/lifespan.py:lifespan()` opens and disposes process-scoped database
resources.

## Request boundary and business modules

Endpoint functions in `api/v1/endpoints/` parse request schemas, depend on
`get_current_user` and `get_db_session`, and call business services/adapters.
Examples:

- `documents.upload_document()` calls `DocumentService.upload()`, then selects
  synchronous orchestration or a Celery task.
- `workspaces.py` routes construct a `WorkspaceService` from repository
  adapters.
- `chat.create_chat_completion()` and `stream_chat_completion()` create
  providers and a `RAGPipeline`.
- `conversations.py` handles conversation CRUD and paginated messages.

`modules/*/service.py` contains feature rules. `domain/entities.py` holds
plain domain records; `domain/repositories.py` declares protocols.
`infrastructure/repositories/sqlalchemy.py` implements those protocols and
maps SQLAlchemy rows to domain entities. `AsyncUnitOfWork` exists for explicit
transaction boundaries; request-scoped database sessions also commit/rollback.

## AI classes and adapters

| Symbol | Responsibility | Source |
| --- | --- | --- |
| `IngestionOrchestrator.process()` | Compose extract, clean, chunk, embed, upsert, and record status | `ai/ingestion/pipeline.py` |
| `ExtractionPipeline.extract()` | Choose and run PDF/DOCX/TXT extractor | `ai/ingestion/pipeline.py` |
| `FixedSizeChunker.chunk()` | Split extracted pages at word boundaries with overlap | `ai/ingestion/chunkers/fixed.py` |
| `create_embedding_provider()` | Select configured embedding adapter (OpenAI currently supported) | `ai/embeddings/factory.py` |
| `QdrantVectorStore` | Ensure collection, upsert/search/delete workspace-filtered vectors | `infrastructure/vector_store/qdrant/__init__.py` |
| `create_llm_provider()` | Select OpenAI or Gemini model adapter | `ai/llms/factory.py` |
| `RAGPipeline.answer()` / `stream_answer()` | Validate scope, retrieve context, generate, cite, persist | `ai/rag/pipeline.py` |

There is no reranker or MCP adapter in the current query path.

## Error boundaries

`DocuMindError`, Starlette HTTP errors, Pydantic validation errors, and
unexpected exceptions are converted by `api/middleware/error_handlers.py`.
Provider adapters use bounded retries for transient upstream failures and
safe error messages. See the
[request lifecycle diagram](../diagrams/api-request-lifecycle.md).
