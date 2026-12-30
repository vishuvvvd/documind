# Frontend-to-backend communication

```mermaid
sequenceDiagram
    actor User
    participant UI as React feature component
    participant Service as Feature API service
    participant Client as Central browser API client
    participant BFF as Next.js BFF
    participant API as FastAPI
    participant Store as PostgreSQL / Qdrant / provider

    User->>UI: interact (load, upload, or ask)
    UI->>Service: typed operation
    Service->>Client: endpoint + params/body
    Client->>BFF: same-origin /api/backend/v1 route
    BFF->>BFF: approve route and HTTP method
    BFF->>API: internal /api/v1 request
    API->>API: authenticate, validate, authorize
    API->>Store: execute feature operation
    Store-->>API: result
    API-->>BFF: status, headers, JSON or SSE stream
    BFF-->>Client: preserve response and request ID
    Client-->>Service: typed data or normalized ApiError
    Service-->>UI: query result
    UI-->>User: loading, data, empty, or error state
```

Upload uses multipart form data and XHR progress reporting. Streaming chat
preserves the response stream end to end.
