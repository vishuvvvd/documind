# Database overview

## What is stored where?

PostgreSQL stores related application records and enforces keys and
constraints. It is not the only data store:

| Store | Data |
| --- | --- |
| PostgreSQL | Users, workspaces/memberships, document metadata, conversations/messages, audit records, refresh-token digests |
| Backend storage adapter | Original file bytes (local storage in the current configuration) |
| Qdrant | Embedding vectors and text/chunk payloads |
| Redis | Celery broker/results/locks when background ingestion is used |

The separation lets relational queries answer “who owns this conversation?”
while Qdrant answers “which passages resemble this question?”

## ORM and database connections

SQLAlchemy models under `backend/src/documind/infrastructure/database/models/`
describe PostgreSQL tables. Pydantic schemas describe HTTP payloads and are not
the database schema.

`DatabaseManager` in `infrastructure/database/session.py` creates an async
SQLAlchemy engine and `async_sessionmaker`. The engine enables `pool_pre_ping`
and uses configured pool size, overflow, and recycle settings. FastAPI's
`lifespan()` creates the manager once per process and disposes it at shutdown.
`get_db_session()` yields a session, commits on successful endpoint completion,
and rolls back on an exception.

The engine uses the asyncpg PostgreSQL driver. SQLAlchemy expressions bind
values rather than constructing query SQL by concatenating user input.

## Transaction notes

Request-scoped sessions commit after the dependency yields back successfully
and roll back on failure. `AsyncUnitOfWork` exists for callers that need an
explicit enter/commit/rollback boundary. Cross-store operations are not one
atomic database transaction: PostgreSQL, local storage, Qdrant, and Redis must
be reconciled by application logic and operational recovery.

See [entity relationships](entity-relationships.md) and
[database operations](database-operations.md).
