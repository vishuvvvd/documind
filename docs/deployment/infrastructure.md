# Infrastructure

## Application Compose services

| Service | Image/build | Role |
| --- | --- | --- |
| `frontend` | Built from `frontend/Dockerfile` | Next.js web and BFF |
| `backend` | Built from `backend/Dockerfile` | FastAPI API |
| `postgres` | PostgreSQL 17 | Relational metadata |
| `redis` | Redis 7 Alpine | Optional Celery broker/locks |
| `qdrant` | Qdrant v1.13.6 | Vector collection/search |

PostgreSQL and Qdrant use named volumes in the base compose file. The backend
document storage path is not separately mounted there, so container-local
files may be lost when a container is replaced.

## Development/production overrides

`docker-compose.dev.yml` enables backend Uvicorn reload and mounts backend
source. `docker-compose.prod.yml` currently adds a restart policy for backend;
the file does not configure TLS, hardened networking, secrets management,
autoscaling, backups, or a production migration job.

The backend contains a local filesystem storage implementation. The
`infrastructure/storage/s3.py` module is only a stub, so the declared `boto3`
dependency does not establish a working S3 upload path.

## Observability override

The observability compose file adds:

- OpenTelemetry Collector for OTLP/HTTP.
- Tempo for traces and Prometheus for metrics.
- Loki for logs and Grafana as the UI.
- Optional Alloy Docker-log collection profile.
- Optional cAdvisor container metrics profile for Linux.

See [observability guide](../observability-guide.md). Alloy's Docker socket
mount and cAdvisor's privileged visibility are local-only high-trust
permissions.

## Network and data persistence

Application services communicate over the Compose network. Grafana and
Prometheus ports are published to localhost by the observability override;
the collector's OTLP ports are also localhost-bound. Review every port,
volume, and permission before using these examples outside a developer
machine.
