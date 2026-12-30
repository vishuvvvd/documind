# Database migrations

Alembic records schema changes in ordered Python migration files. Models
describe the current shape; a migration applies that shape to an existing
database. Do not edit a deployed database manually as a substitute for a
migration.

## Current history

| Revision | Parent | Change |
| --- | --- | --- |
| `0001_initial_documind` | None | Creates users, workspaces, memberships, documents, conversations, messages, audit logs, and their initial keys/indexes |
| `0002_refresh_tokens` | `0001_initial_documind` | Adds refresh token session table and lookup index |

Files: `backend/alembic/versions/20261230_0001_initial_documind_schema.py`
and `backend/alembic/versions/20261230_0002_refresh_tokens.py`.

## Apply migrations

From `backend/`, after configuring a reachable PostgreSQL database:

```bash
uv run alembic upgrade head
```

The backend README also documents an optional macOS database initialization
script for creating missing local database objects. It uses configured
database URLs and does not replace the Alembic schema upgrade.

## Create and review a migration

The repository's documented command is:

```bash
uv run alembic revision --autogenerate -m "describe change"
```

Review the generated `upgrade()` and `downgrade()` operations against model
changes before applying them. A migration should be committed alongside the
model change and exercised against a test database.

## Current limitation

The root `README.md` contains older setup wording claiming migrations are not
included; the backend directory contains the two migrations listed above and
its own README documents `uv run alembic upgrade head`. Prefer the actual
migration history and backend setup guide.
