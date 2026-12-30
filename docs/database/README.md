# Database documentation

PostgreSQL is the relational source of truth for users, workspaces, document
metadata, conversations, and refresh-token sessions. Uploaded file bytes are
stored through the backend storage adapter; semantic vectors and chunk payloads
are stored in Qdrant; Redis supports optional Celery work.

| Topic | Document |
| --- | --- |
| Architecture and connection lifecycle | [Database overview](database-overview.md) |
| Tables and exact model fields | [Tables and columns](tables-and-columns.md) |
| Relationships | [Entity relationships](entity-relationships.md) |
| Keys, indexes, and checks | [Indexes and constraints](indexes-and-constraints.md) |
| Alembic history | [Migrations](migrations.md) |
| Local operation and backup considerations | [Database operations](database-operations.md) |
| Entity diagram | [ER diagram](../diagrams/database-er-diagram.md) |

The facts here are based on SQLAlchemy models and committed Alembic migrations.
Run migrations before normal API use; do not infer table creation from the
application starting.
