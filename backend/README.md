# DocuMind backend

An independent Python application built with FastAPI, Pydantic, SQLAlchemy, and `uv`.

## Development

Requires Python 3.14.x and [uv](https://docs.astral.sh/uv/).

```bash
uv python install 3.14
uv sync --locked
uv run python -c "import documind; print(documind.__version__)"
uv run ruff check .
uv run mypy src tests
uv run pytest
```

## Run the API

```bash
uv run uvicorn documind.main:app --host 0.0.0.0 --port 8000
```

## PostgreSQL setup on macOS

PostgreSQL 17 is sufficient. Start the Homebrew service and initialize DocuMind's database:

```bash
brew services start postgresql@17
uv run python scripts/init_database.py
uv run alembic upgrade head
uv run uvicorn documind.main:app --host 0.0.0.0 --port 8000 --reload
```

The initializer reads `DATABASE_URL` and creates missing role/database objects only. It uses
`POSTGRES_ADMIN_DATABASE_URL` for local administration and never drops or overwrites database
objects. The default administrator URL uses the current macOS PostgreSQL role through a Unix
socket. Set `DATABASE_URL` to a valid `postgresql+asyncpg://` URL before initializing.

## Request logging and exceptions

- Development uses readable console logs; production emits structured JSON.
- Every request receives an `X-Request-ID` header and a matching structured log context.
- Authorization headers, secrets, tokens, passwords and document content are redacted.
- API errors use `APIErrorResponse`; validation and unexpected exceptions have distinct stable codes.

## Database relationships

- A `Workspace` is owned by a `User` and scoped collections cover documents and conversations.
- `WorkspaceMembership` is the authorization join: one membership per `(workspace_id, user_id)`, with a constrained owner/admin/member/viewer role.
- Documents store provider metadata and an external `storage_reference`; PostgreSQL never stores file bytes.
- Conversations belong to workspaces and contain ordered messages; message `(conversation_id, sequence)` is unique.
- Audit events retain optional workspace and actor references and append-only metadata.

Composite indexes support workspace/status document filtering, workspace or actor audit timelines, and conversation chronology. Membership uses `(workspace_id, user_id)` uniqueness plus a `(user_id, role)` lookup index.

Create or update migrations with:

```bash
uv run alembic revision --autogenerate -m "describe change"
uv run alembic upgrade head
```

## Domain and repository architecture

Dependency direction is one-way:

```text
API/modules -> domain contracts and entities -> infrastructure repository adapters -> SQLAlchemy models
```

Domain entities contain persistence-neutral business invariants. Repository protocols live in `documind.domain.repositories` and describe focused use cases. SQLAlchemy adapters in `documind.infrastructure.repositories` translate ORM models to domain entities.

Document and conversation repository reads and mutations always require `workspace_id`; every query includes the workspace predicate, preventing cross-workspace access. Transactions belong to `AsyncUnitOfWork`: repository methods flush changes, while the unit of work explicitly commits or rolls back.

## Authentication

The Next.js application acts as a server-side BFF. FastAPI stores short-lived access JWTs and
rotating refresh tokens in `HttpOnly; Secure; SameSite=Lax` cookies. JavaScript never receives
token values. Access JWTs validate issuer, audience, signature and standard time claims; refresh
tokens are 384-bit opaque values whose SHA-256 digest only is persisted.

Mutating requests require an exact allowed `Origin` and a double-submit CSRF cookie/header pair.
Logout revokes the presented refresh session; refresh rotation detects reuse and revokes the
whole token family. Workspace authorization uses `WorkspaceMembership` roles:
`viewer < member < admin < owner`.

Login throttling is process-local for a single instance and should be backed by Redis for
production, with a sliding window keyed by IP and normalized email. Production deployments must
set `JWT_SIGNING_KEY`, enable secure cookies, configure exact CORS origins, and use HTTPS.

## User and workspace APIs

- `GET/PATCH /api/v1/users/me` manages the authenticated user's profile.
- `POST /api/v1/workspaces` creates a workspace and grants the creator the `owner` role.
- `GET /api/v1/workspaces` is paginated by `offset` and `limit` and returns only memberships.
- `GET/PATCH /api/v1/workspaces/{workspace_id}` requires workspace membership; updates require
  `admin` or `owner`.
- `POST /api/v1/workspaces/{workspace_id}/members` requires `admin` or `owner`. Only an owner
  may add another owner.

All write endpoints use Pydantic request schemas, reject unknown fields, and return standardized
API errors. FastAPI's OpenAPI schema exposes the request and response models and all route tags.

## Document uploads

- `POST /api/v1/documents` accepts multipart `workspace_id` and `file`.
- The initial supported types are PDF, DOCX and UTF-8 TXT, with MIME, extension and signature
  validation plus a 25 MB default size limit.
- Files are stored below `LOCAL_STORAGE_PATH/<workspace_id>/<document_id>.<ext>`;
  original filenames and public frontend paths are never used as storage names.
- PostgreSQL stores document metadata and processing status only. Extraction and embeddings are
  intentionally separate future stages.
