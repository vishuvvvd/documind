# Frontend architecture

```mermaid
flowchart TB
    Root[Next.js App Router root layout] --> Providers[Theme, Query, tooltip and toaster providers]
    Providers --> AuthRoutes[Auth route group]
    Providers --> Protected[Protected layout: server cookie check]
    Protected --> Shell[AppShell navigation]
    Shell --> Pages[Dashboard, workspace, document and conversation pages]
    Pages --> Features[Feature components]
    Features --> Hooks[TanStack Query hooks]
    Features --> Local[Local component state]
    Hooks --> Services[Feature API services]
    Services --> Client[Central browser API client]
    Client --> Registry[Central endpoint registry and OpenAPI types]
    Client --> BFF[Same-origin Next.js BFF]
    BFF --> FastAPI[FastAPI backend]
    Features --> UI[Shared UI primitives and feedback states]
    Chat[ChatPanel] --> Stream[Fetch stream and SSE parser]
    Stream --> BFF
```

The QueryClient cache holds server state; local component state holds transient
interaction state. See the
[frontend state chapter](../front-end-learning-notes.md#5-state-management).
