# Backend architecture

```mermaid
flowchart TB
    Request[HTTP request] --> Middleware[FastAPI middleware and dependencies]
    Middleware --> Routes[api/v1 endpoint handlers]
    Routes --> Modules[Feature services and API schemas]
    Routes --> RAG[AI RAG and ingestion pipelines]
    Modules --> Contracts[Domain entities and repository protocols]
    RAG --> Contracts
    Contracts --> SQLAdapter[SQLAlchemy repository adapters]
    SQLAdapter --> DB[(PostgreSQL)]
    Modules --> Storage[Local storage adapter]
    RAG --> Embeddings[Embedding provider factory]
    RAG --> LLM[LLM provider factory]
    RAG --> Vectors[VectorStore interface]
    Embeddings --> OpenAI[OpenAI embedding HTTP adapter]
    LLM --> ModelAdapters[OpenAI or Gemini HTTP adapter]
    Vectors --> Qdrant[Qdrant adapter]
    OpenAI --> External[External provider APIs]
    ModelAdapters --> External
    Qdrant --> VectorDB[(Qdrant)]
    Routes -.-> Observability[Request IDs, structlog, OTel, Prometheus]
    Worker[Optional Celery task] --> RAG
    Worker --> Redis[(Redis broker/lock)]
```

The repository separates HTTP handlers, feature services, domain contracts,
and infrastructure adapters. Some endpoints directly construct adapters; the
diagram represents conceptual responsibilities, not a universal dependency
injection container.
