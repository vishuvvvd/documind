# RAG workflow

## Document ingestion

```mermaid
flowchart LR
    Upload[Multipart document upload] --> Validate[Membership, type, size and signature validation]
    Validate --> Storage[Store original file]
    Validate --> Metadata[(Document metadata in PostgreSQL)]
    Storage --> Extract[PDF, DOCX or TXT extraction]
    Extract --> Clean[Text cleaning]
    Clean --> Chunk[Fixed-size word-boundary chunks with overlap]
    Chunk --> Embed[OpenAI embedding provider]
    Embed --> Upsert[Upsert vectors and workspace/document payload]
    Upsert --> Qdrant[(Qdrant cosine collection)]
    Upsert --> Ready[Document status ready]
    Ready --> Metadata
```

The upload may run synchronously (default) or be queued to Celery when
background processing is configured.

## Query and generation

```mermaid
sequenceDiagram
    actor User
    participant API as Chat endpoint
    participant RAG as RAGPipeline
    participant PG as PostgreSQL
    participant Embed as Embedding provider
    participant Qdrant
    participant LLM as OpenAI or Gemini
    participant Browser as Frontend SSE parser

    User->>API: workspace, conversation, question, optional document IDs
    API->>RAG: stream_answer()
    RAG->>PG: verify membership and active conversation
    RAG->>Embed: embed question with configured embedding model
    RAG->>Qdrant: similarity search with required workspace filter
    Qdrant-->>RAG: top matching chunks and scores
    RAG->>PG: load bounded history and persist user question
    RAG->>LLM: system rules + history + bounded SOURCE CONTEXT + question
    LLM-->>RAG: generated token chunks and usage
    RAG-->>Browser: citations, token, done or error SSE events
    RAG->>PG: persist answer, citations and provider metadata
    Browser-->>User: incrementally render answer and citations
```

No distinct reranker is present. Vector results are used directly.
