# Service-layer design

## Backend

HTTP endpoints form the transport layer. Feature services apply rules and
combine repository/storage operations. Domain repository protocols define
operations without binding the domain to SQLAlchemy. Infrastructure adapters
run database queries and map models to domain entities.

Example document path:

```text
documents.upload_document()
  -> DocumentService.upload()
  -> WorkspaceRepository.is_member()
  -> Storage.save()
  -> DocumentRepository.create()
  -> IngestionOrchestrator.process()
  -> Extraction / cleaning / chunking / embedding / Qdrant upsert
```

Example workspace path:

```text
workspaces endpoint
  -> WorkspaceService.create/update/add_member()
  -> WorkspaceRepository and UserRepository protocols
  -> SQLAlchemyWorkspaceRepository / SQLAlchemyUserRepository
```

The chat endpoints wire provider adapters and `RAGPipeline` directly; RAG
persists messages using the request `AsyncSession` and queries Qdrant through
its vector-store interface.

## Frontend

Feature services are typed wrappers around `browserApiRequest`, upload, or
stream functions. Hooks bind service calls to React Query keys and perform
cache updates/invalidation. Components consume hooks and render states.

This is intentionally not described as an Axios interceptor architecture:
the code uses Fetch/XHR with centralized helper functions.
