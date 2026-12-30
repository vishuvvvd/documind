# Build and deployment

## Frontend

From `frontend/`:

```bash
npm ci
npm run lint
npm run typecheck
npm run test
npm run build
```

`next.config.ts` sets `output: "standalone"`. The frontend Dockerfile uses a
dependency stage, a Node 22 build stage, and a smaller Node 22 runner stage.
The runner starts `node server.js` and exposes port 3000. Public values are
build-time inputs; private backend URL is a server runtime value.

## Backend

From `backend/`:

```bash
uv sync --locked
uv run ruff check .
uv run ruff format --check .
uv run mypy src
uv run pytest
```

`backend/Dockerfile` uses Python 3.14 slim and `uv`, installs locked
non-development dependencies, creates a non-root runtime user, and starts
Uvicorn on port 8000 with proxy headers enabled.

## Compose deployment

```bash
docker compose -f infrastructure/docker/docker-compose.yml up --build -d
docker compose -f infrastructure/docker/docker-compose.yml ps
```

The compose file builds both applications and starts their local dependencies.
It does not define an Alembic migration service or a worker. Migrate the
database before authenticated/document workflows and start a Celery worker
separately if background ingestion is configured.

## CI status

`.github/workflows/backend-ci.yml` installs the locked backend dependencies
and runs Ruff check/format and pytest. The frontend CI, security, and release
workflow files currently have placeholder jobs; do not interpret their
presence as completed automated coverage.

No production release procedure, cloud host, or orchestration deployment is
specified by the current repository.
