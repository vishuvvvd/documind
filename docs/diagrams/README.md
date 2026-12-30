# Architecture diagrams

These Mermaid diagrams are based on the current source and Compose files.
They show only implemented components; in particular, the MCP diagram records
that no MCP client/server exists rather than inventing one.

| Diagram | Focus |
| --- | --- |
| [System architecture](system-architecture.md) | Applications and their data/infrastructure dependencies |
| [Backend architecture](backend-architecture.md) | Backend layers and adapter boundaries |
| [Frontend architecture](frontend-architecture.md) | App Router, feature modules, API client, and query state |
| [Frontend/backend communication](frontend-backend-communication.md) | Browser-to-BFF-to-FastAPI boundary |
| [API request lifecycle](api-request-lifecycle.md) | Request/response and streaming sequence |
| [Authentication flow](authentication-flow.md) | Cookie login, refresh, and protected request |
| [RAG workflow](rag-workflow.md) | Ingestion and retrieval/generation |
| [MCP status](mcp-architecture.md) | Explicitly absent MCP integration |
| [Database ER diagram](database-er-diagram.md) | PostgreSQL entities and foreign-key relationships |
| [Deployment architecture](deployment-architecture.md) | Compose services and local observability |
| [Logging and errors](logging-and-error-handling.md) | Request IDs, trace context, errors, and logs |
