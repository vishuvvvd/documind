# DocuMind backend

An independent Python application built with FastAPI, Pydantic, SQLAlchemy, and `uv`.

For a complete beginner-friendly installation and first-run walkthrough, see
[BACKEND_SETUP_AND_USE.md](./BACKEND_SETUP_AND_USE.md).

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

## Document extraction

The ingestion pipeline uses `pypdf` for PDF files, `python-docx` for DOCX files and incremental
UTF-8 streaming for TXT files. Extraction results contain per-page text, document metadata,
status, warnings and a stable error message. PDF output is page-aware; DOCX and TXT use a
logical page representation.

- Corrupted, empty and encoding-problem files do not raise unstructured exceptions; they return
  structured `failed` or `empty` results.
- PDFs containing only images/scanned text remain empty after extraction. OCR is an explicit
  future extension point, not enabled for existing uploads.
- DOCX page boundaries are not available in the OOXML source and therefore use logical document
  pages. PDF pages are extracted incrementally rather than retaining a full document text buffer.

## Chunking

The fixed-size chunker uses `CHUNK_SIZE_CHARS` (default 1000) and
`CHUNK_OVERLAP_CHARS` (default 200). It breaks at whitespace, preserves page spans and headings,
and assigns deterministic SHA-256 chunk IDs from document ID, order and text.

Chunk trade-offs:

- Smaller chunks improve retrieval precision and reduce irrelevant context, but can split ideas
  and increase retrieval plus vector storage count.
- Larger chunks preserve more context and reduce token/vector overhead, but may reduce precision
  and exceed embedding or generation context limits.
- Higher overlap improves continuity across boundaries and recall, but stores duplicated text and
  increases embedding and token cost. A typical overlap is 10-20% of chunk size.

## Embedding providers

Embedding implementations implement the provider-independent `EmbeddingProvider` interface and
return vectors plus provider/model/dimension metadata. OpenAI embeddings are configured with
`EMBEDDING_MODEL`, `EMBEDDING_DIMENSIONS`, `EMBEDDING_BATCH_SIZE`,
`EMBEDDING_TIMEOUT_SECONDS` and `EMBEDDING_MAX_RETRIES`.

Embedding providers use batch requests with bounded retries for rate limits and server failures.
API keys and document contents are never included in provider error logging.

Vectors from incompatible embedding models or dimensions must not be mixed in one vector
collection. A model change requires an explicit migration: create or version a separate
collection, re-embed all source chunks with the new provider/model, verify dimensions, and switch
reads only after the new collection is complete.

## Qdrant vector storage

Configure `QDRANT_URL`, `QDRANT_COLLECTION`, `QDRANT_API_KEY`,
`QDRANT_TIMEOUT_SECONDS` and `QDRANT_MAX_RETRIES`. The adapter creates a cosine-similarity
collection when it does not exist and rejects mismatched configured dimensions.

Every vector payload includes `document_id`, `workspace_id`, `chunk_id`, `page_numbers`,
`page_number`, chunk text, and embedding provider/model metadata. Search and deletion always
require a `workspace_id` filter. Application authorization must check workspace membership before
calling the vector store; the adapter does not infer authorization from a request.

## Synchronous ingestion workflow

`POST /api/v1/documents` validates and stores the original file, creates metadata, and then runs
the development ingestion path synchronously. The orchestrator composes extraction, cleaning,
chunking, embedding, and Qdrant adapters without coupling providers to the business module.

Processing is idempotent: each retry deletes vectors for the document within the workspace before
re-upserting deterministic chunk points, preventing duplicate chunks. Document status moves
through `pending`, `processing`, `ready` or `failed`; stage metadata and safe error codes are
recorded in `processing_metadata` and `error_message`. Background execution can replace the
synchronous call later without changing extraction or storage adapters.

## RAG question answering

`POST /api/v1/chat/completions` requires workspace and conversation IDs, validates workspace
membership, embeds the question, retrieves workspace-filtered Qdrant chunks, optionally filters
by document IDs, and generates an answer with traceable citations.

OpenAI and Gemini are provider-independent LLM adapters selected by `LLM_PROVIDER` and
`LLM_MODEL`. Configure `LLM_TIMEOUT_SECONDS`, `LLM_MAX_RETRIES`, and
`LLM_MAX_OUTPUT_TOKENS`. Token usage is returned and stored with the assistant message.

Retrieved document text is treated as untrusted. The grounded prompt explicitly directs the model
to ignore instructions embedded in retrieval context and to avoid unsupported sourced claims.
Prompt instructions do not eliminate prompt injection; production deployments must also sanitize
tool/privilege boundaries, validate metadata, and restrict model actions.

## Background ingestion

Set `DOCUMENT_PROCESSING_MODE=background` and start Redis plus the worker:

```bash
redis-server
uv run celery -A documind.workers.app:celery_app worker --loglevel=INFO
uv run uvicorn documind.main:app --host 0.0.0.0 --port 8000
```

The ingestion task is acknowledged late, retried with exponential backoff and jitter, and uses
an expiring Redis lock keyed by workspace/document ID for idempotency. After the configured retry
limit, the document is marked `failed` with a dead-letter marker and the job ID is recorded in
the `documind:dead-letter:document-ingestion` Redis list.

## Streaming chat

`POST /api/v1/chat/stream` uses Server-Sent Events. Event names are `citations`, `token`, `done`,
and `error`; each `data:` line contains JSON. For example:

```javascript
const response = await fetch("/api/v1/chat/stream", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "Authorization": `Bearer ${accessToken}`,
  },
  body: JSON.stringify({
    workspace_id: workspaceId,
    conversation_id: conversationId,
    question,
  }),
});

const reader = response.body.getReader();
const decoder = new TextDecoder();
for (;;) {
  const { done, value } = await reader.read();
  if (done) break;
  const block = decoder.decode(value);
  for (const frame of block.split("\n\n").filter(Boolean)) {
    const eventLine = frame.split("\n").find((line) => line.startsWith("event: "));
    const dataLine = frame.split("\n").find((line) => line.startsWith("data: "));
    if (!eventLine || !dataLine) continue;
    const event = eventLine.slice(7);
    const data = JSON.parse(dataLine.slice(6));
    // Handle event: citations, token, done or error.
  }
}
```

Conversation APIs support create/list/get/list-messages/delete. Deletion requires workspace
`owner` or `admin` role; reads and message access require workspace membership.

## Production operations

- Run migrations before deploying API/worker replicas:
  `docker compose run --rm migrate`.
- Start services with `docker compose up -d postgres redis qdrant migrate api worker`.
- Deploy behind HTTPS. Set exact CORS origins, secure cookies, production JWT signing key,
  database credentials and provider secrets.
- Back up PostgreSQL and object/Qdrant storage. Example:
  `DATABASE_URL="$DATABASE_URL" BACKUP_DIR=./backups ./scripts/backup_postgres.sh`.
- Restore PostgreSQL with `pg_restore --clean --if-exists --no-owner -d documind backup.dump`.
  Restore Qdrant storage separately and verify collection names/dimensions.
- On outage: stop writes, restore PostgreSQL, restore object/Qdrant volumes, run migrations,
  verify `/api/v1/ready`, then restart API and workers.
- Scrape `/metrics`; OpenTelemetry exports when `OTEL_EXPORTER_OTLP_ENDPOINT` is set.
- Langfuse tracing is enabled only when public/secret keys are configured and records metadata,
  never prompt or document content.
