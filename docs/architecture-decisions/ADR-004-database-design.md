# ADR-004: Database design

- **Status:** Inferred from implementation; no formal decision record found.
- **Date:** Not established.

## Context and problem

Users, workspace membership, document metadata, conversations, and refresh
sessions need durable relationships, constraints, and transactions. Document
bytes and semantic vectors have different storage/query requirements.

## Decision observed

PostgreSQL stores relational application metadata using SQLAlchemy async and
asyncpg. Alembic migrations define the schema. Uploaded file bytes are handled
through a storage adapter; vectors are stored in Qdrant. Redis supports
background processing.

## Alternatives considered

- Store all content and search records in one relational database.
- Use a document database for all application metadata.
- Store all uploaded bytes directly in PostgreSQL.

These are comparison points rather than historically verified decisions.

## Reasons and trade-offs

PostgreSQL foreign keys and constraints support workspace/user/message
relationships. Qdrant provides vector similarity search. Keeping file bytes
outside PostgreSQL avoids large blobs in relational rows but creates a
multi-store consistency/backup responsibility.

## Consequences

- Database migrations must be applied before serving normal API traffic.
- Backup and recovery must include PostgreSQL, local/object file storage, and
  Qdrant data.
- Workspace IDs must scope both SQL repository queries and vector search.

## Relevant source

- `backend/src/documind/infrastructure/database/models/`
- `backend/src/documind/infrastructure/database/session.py`
- `backend/alembic/versions/`
- `backend/src/documind/infrastructure/storage/`
- `backend/src/documind/infrastructure/vector_store/qdrant/`
