# Database operations

## Local startup

The repository Compose file can start PostgreSQL with its development
services:

```bash
docker compose -f infrastructure/docker/docker-compose.yml up postgres
```

If using local PostgreSQL on macOS, follow `backend/BACKEND_SETUP_AND_USE.md`
and `backend/README.md` for the database initializer and setup command. Those
commands depend on process configuration; do not publish local database
credentials.

## Readiness and schema

After PostgreSQL is available, apply:

```bash
cd backend
uv run alembic upgrade head
```

Check `GET /api/v1/ready` after starting FastAPI. A successful process start
alone does not prove database connectivity or that schema migrations are
current.

## Backups and recovery

The backend setup guide describes a PostgreSQL backup/restore procedure.
Qdrant and file storage need separate backups; a PostgreSQL backup alone does
not contain document bytes or vectors. Validate restored references, Qdrant
collection name/dimensions, and application readiness before reopening writes.

## Query and operational cautions

- Use workspace-scoped repository calls for document/conversation access.
- Keep transactions short; do not hold database transactions open for
  unrelated long-running provider work where a separate boundary is possible.
- `messages.sequence` is unique within a conversation.
- Monitor database pool capacity and connection failures under concurrency.
- Do not drop volumes or run destructive schema/data operations unless their
  impact is understood and data is intentionally disposable.
