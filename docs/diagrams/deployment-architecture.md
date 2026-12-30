# Deployment architecture

```mermaid
flowchart TB
    Browser[Browser] -->|localhost:3000| Frontend[Next.js standalone container]
    Frontend -->|Compose network :8000| Backend[FastAPI container]
    Backend --> Postgres[(PostgreSQL 17)]
    Backend --> Redis[(Redis 7)]
    Backend --> Qdrant[(Qdrant)]
    Backend --> Files[Container-local document storage]
    Redis -. optional background work .-> Worker[Celery worker process]
    Backend -. OTLP HTTP .-> Collector[OpenTelemetry Collector]
    Frontend -. OTLP HTTP .-> Collector
    Collector --> Tempo[(Tempo)]
    Collector --> Prometheus[(Prometheus)]
    Backend -. scrape /metrics .-> Prometheus
    Alloy[Optional container-logs profile] -.-> Loki[(Loki)]
    Grafana[Grafana :3001] --> Tempo
    Grafana --> Prometheus
    Grafana --> Loki
```

The primary app Compose file defines frontend, backend, PostgreSQL, Redis, and
Qdrant. Observability components are an optional Compose override. No
Kubernetes or cloud deployment manifests were verified.
