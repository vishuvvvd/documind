# Local development setup

## Option A: Docker Compose

From the repository root, start the application stack:

```bash
docker compose -f infrastructure/docker/docker-compose.yml up --build
```

The compose file builds Next.js and FastAPI and starts PostgreSQL, Redis, and
Qdrant. The base compose file references a checked-in backend example
environment file; it does not automatically apply schema migrations. If the
database has no schema, run the backend's documented Alembic upgrade after
ensuring the database URL targets the Compose PostgreSQL service.

Open `http://localhost:3000` for the website, `http://localhost:8000/docs` for
FastAPI Swagger UI, and `http://localhost:8000/api/v1/ready` for readiness.
Stop with Ctrl+C or `docker compose ... down`. Avoid `down -v` unless you
intentionally want to remove persistent database/vector data.

## Option B: run the applications separately

Start supporting services:

```bash
docker compose -f infrastructure/docker/docker-compose.yml up postgres redis qdrant
```

Backend terminal:

```bash
cd backend
uv python install 3.14
uv sync --locked
uv run alembic upgrade head
uv run uvicorn documind.main:app --reload --host 0.0.0.0 --port 8000
```

Frontend terminal:

```bash
cd frontend
npm ci
npm run dev
```

Configure only the documented variable names for your local setup. Do not
commit secrets, paste local `.env` values into logs, or put provider
credentials in `NEXT_PUBLIC_` variables. See
[environment configuration](environment-configuration.md).

## Requirements

- Docker Desktop for the Compose path.
- Python `>=3.14,<3.15` and `uv` for backend development.
- Node.js 22 and npm for frontend development.
- PostgreSQL for API persistence; Qdrant for document similarity search;
  Redis/Celery only if background ingestion is enabled.
