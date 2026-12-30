# API request lifecycle

```mermaid
sequenceDiagram
    actor User
    participant UI as Frontend component
    participant Query as TanStack Query / service
    participant BFF as Next.js catch-all BFF
    participant Middleware as FastAPI middleware
    participant Auth as Authentication dependency
    participant Endpoint as API endpoint
    participant Service as Feature service or RAG pipeline
    participant Adapter as Repository / provider adapter
    participant Data as PostgreSQL, storage, Qdrant, or AI provider

    User->>UI: perform an action
    UI->>Query: request operation
    Query->>BFF: same-origin request with cookies and request ID
    BFF->>BFF: allowlist path and method
    BFF->>Middleware: forward approved request
    Middleware->>Middleware: request ID, CSRF, CORS, metrics and trace
    Middleware->>Auth: resolve current user when required
    Auth-->>Endpoint: validated user
    Endpoint->>Endpoint: Pydantic input validation
    Endpoint->>Service: call business operation
    Service->>Adapter: scoped persistence/integration operation
    Adapter->>Data: query, write, or provider request
    Data-->>Adapter: result
    Adapter-->>Service: domain result
    Service-->>Endpoint: response or event
    Endpoint-->>Middleware: JSON response or SSE
    Middleware-->>BFF: response with X-Request-ID
    BFF-->>Query: forward response
    Query-->>UI: cache/update or normalized error
    UI-->>User: rerender
```

Specific integration paths are described in the
[backend request chapter](../back-end-learning-notes.md#4-api-and-request-lifecycle).
