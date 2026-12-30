# System architecture

```mermaid
flowchart LR
    Person[User] --> Browser[Browser and React UI]
    Browser -->|same-origin API requests| BFF[Next.js BFF]
    BFF -->|approved routes and methods| API[FastAPI]
    API --> PG[(PostgreSQL)]
    API --> Files[(Local file storage)]
    API --> Qdrant[(Qdrant vector store)]
    API -->|optional queue and lock| Redis[(Redis)]
    Redis --> Worker[Celery ingestion worker]
    Worker --> PG
    Worker --> Files
    Worker --> Qdrant
    API -->|embedding and generation HTTP| Providers[OpenAI or Gemini]
    Worker -->|embedding HTTP| Providers
    Browser -.->|optional same-origin OTLP proxy| Telemetry[Next.js telemetry route]
    BFF -.->|OTLP HTTP| Collector[OpenTelemetry Collector]
    API -.->|OTLP HTTP| Collector
    Worker -.->|OTLP metrics/traces| Collector
    Telemetry -.-> Collector
    Collector --> Tempo[(Tempo)]
    Collector --> Prometheus[(Prometheus)]
    API -.->|/metrics scrape| Prometheus
    Alloy[Optional Alloy container-log profile] -.-> Loki[(Loki)]
    Grafana[Grafana] --> Tempo
    Grafana --> Prometheus
    Grafana --> Loki
```

Browser API requests traverse the Next.js BFF; browser telemetry uses a
separate same-origin proxy when it is enabled. The server telemetry path and
Compose services are described in
[deployment architecture](deployment-architecture.md).
