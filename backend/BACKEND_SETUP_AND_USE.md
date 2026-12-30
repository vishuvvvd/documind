# DocuMind Backend: Setup and First-Run Guide

This guide explains how to install and run the DocuMind backend, even if you have not
worked with Python, PostgreSQL, Redis or Qdrant before.

The backend provides:

- User registration and login
- Workspaces and workspace members
- PDF, DOCX and TXT document uploads
- Text extraction, chunking and embeddings
- Vector search with Qdrant
- Grounded chat and Server-Sent Events streaming

## 1. What you need

Use macOS with Homebrew. Docker Desktop is optional for Redis and Qdrant; PostgreSQL
can run locally through Homebrew.

Install the following tools:

```bash
brew install uv postgresql@17 redis
brew services start postgresql@17
brew services start redis
```

Verify PostgreSQL and Redis:

```bash
pg_isready -h localhost -p 5432
redis-cli ping
```

Expected responses:

- `localhost:5432 - accepting connections`
- `PONG`

Docker Desktop is also needed if you run Qdrant or the complete Docker Compose stack:

```bash
open -a Docker
docker info
```

## 2. Open the backend folder

```bash
cd /Users/vishalpatil/Projects/PYTHON_NEXT_AI/documind/backend
```

List the project files and confirm that `pyproject.toml` exists:

```bash
ls
```

## 3. Install Python and project dependencies

DocuMind requires Python 3.14. uv manages both Python and the virtual environment.

```bash
uv python install 3.14
uv sync --locked
```

Confirm the environment:

```bash
uv run python --version
uv run python -c "import documind; print(documind.__version__)"
```

The Python version should begin with `3.14` and the package version should print `0.1.0`.

## 4. Configure environment variables

Create the local environment file:

```bash
cp .env.example .env
```

Generate a strong JWT signing key:

```bash
openssl rand -hex 32
```

Edit `.env`:

```bash
nano .env
```

Set at least these values:

```dotenv
APP_ENV=development
DATABASE_URL=postgresql+asyncpg://documind:documind@localhost:5432/documind
JWT_SIGNING_KEY=<paste-the-generated-key>
AUTH_COOKIE_SECURE=false
QDRANT_URL=http://localhost:6333
QDRANT_COLLECTION=documents
DOCUMENT_PROCESSING_MODE=synchronous
```

The password in `DATABASE_URL` must match the PostgreSQL role password that is created
by the setup script. Keep `.env` private and never commit it.

For a local PostgreSQL role, the simplest development password is `documind`.

For staging or production, create a strong password and never use a value like
`documind` or `replace-with-a-long-random-secret`.

## 5. Create PostgreSQL role and database

The setup script creates the `documind` role and `documind` database when missing.
It does not drop or overwrite existing databases.

```bash
uv run python scripts/init_database.py
```

The command should report:

```text
PostgreSQL role and database are ready
```

Verify PostgreSQL login:

```bash
PGPASSWORD=documind psql \
  -h localhost \
  -p 5432 \
  -U documind \
  -d documind \
  -c "SELECT current_database(), current_user;"
```

If you changed the password in `.env`, replace `PGPASSWORD=documind` with the new password.

## 6. Apply database migrations

Apply the existing Alembic migrations:

```bash
uv run alembic upgrade head
uv run alembic check
```

`alembic check` should end with:

```text
No new upgrade operations detected.
```

List the application tables:

```bash
PGPASSWORD=documind psql \
  -h localhost \
  -p 5432 \
  -U documind \
  -d documind \
  -c '\dt'
```

## 7. Start Qdrant

Start Qdrant in Docker:

```bash
docker run -d \
  --name documind-qdrant \
  -p 6333:6333 \
  -v documind-qdrant:/qdrant/storage \
  qdrant/qdrant:v1.16.2
```

Verify the Qdrant health endpoint:

```bash
curl http://localhost:6333/healthz
```

The backend creates the configured collection when document ingestion or chat
first needs it. Recreating an empty collection does not restore vectors lost
with Qdrant data; affected documents must be ingested again.

To stop and restart Qdrant later:

```bash
docker stop documind-qdrant
docker start documind-qdrant
```

## 8. Add provider credentials

OpenAI:

```dotenv
EMBEDDING_PROVIDER=openai
EMBEDDING_MODEL=text-embedding-3-small
EMBEDDING_DIMENSIONS=1536
OPENAI_API_KEY=<your-openai-key>

LLM_PROVIDER=openai
LLM_MODEL=gpt-4o-mini
```

Gemini:

```dotenv
LLM_PROVIDER=gemini
LLM_MODEL=gemini-2.5-flash
GOOGLE_API_KEY=<your-google-key>
```

If you only want to test health and authentication, provider keys may be omitted.
Document embedding and chat require the selected provider credentials.

## 9. Start the backend

Start FastAPI:

```bash
uv run uvicorn documind.main:app --host 0.0.0.0 --port 8000 --reload
```

Open:

- API documentation: <http://127.0.0.1:8000/docs>
- Health endpoint: <http://127.0.0.1:8000/api/v1/health>
- Readiness endpoint: <http://127.0.0.1:8000/api/v1/ready>
- Prometheus metrics: <http://127.0.0.1:8000/metrics>

## 10. Register the first user

Register using Swagger or curl:

```bash
curl -i -X POST http://127.0.0.1:8000/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "demo@example.com",
    "display_name": "Demo User",
    "password": "secure-password-123"
  }'
```

Success is HTTP `201`.

The password must contain at least 12 characters.
DocuMind stores an Argon2id password hash, not plaintext.

## 11. Log in

Log in with cookies so that refresh and access tokens are stored as `HttpOnly` cookies:

```bash
curl -i -X POST http://127.0.0.1:8000/api/v1/auth/login \
  -c cookies.txt \
  -H "Content-Type: application/json" \
  -d '{
    "email": "demo@example.com",
    "password": "secure-password-123"
  }'
```

Success is HTTP `200`.

The login response sets:

- an access-token cookie
- a refresh-token cookie
- a readable CSRF cookie

## 12. Create a workspace

The browser CSRF double-submit process requires both the cookie and an `X-CSRF-Token`
header. Read the CSRF token from the curl cookie jar:

```bash
csrf_token=$(awk '$6 == "documind_csrf" { print $7 }' cookies.txt)

curl -i -X POST http://127.0.0.1:8000/api/v1/workspaces \
  -b cookies.txt \
  -H "Content-Type: application/json" \
  -H "X-CSRF-Token: $csrf_token" \
  -d '{
    "name": "Demo Workspace",
    "slug": "demo-workspace"
  }'
```

Save the workspace `id` from the JSON response.

Example:

```text
"id": "00000000-0000-0000-0000-000000000001"
```

The created user becomes the workspace owner.

## 13. Upload a document

For a local PDF, DOCX or TXT file:

```bash
curl -i -X POST http://127.0.0.1:8000/api/v1/documents \
  -b cookies.txt \
  -H "X-CSRF-Token: $csrf_token" \
  -F "workspace_id=<WORKSPACE_ID>" \
  -F "file=@/absolute/path/to/document.pdf"
```

The request rejects:

- unsupported extensions
- mismatched MIME types
- invalid PDF/DOCX signatures
- invalid UTF-8 TXT content
- files larger than `DOCUMENT_UPLOAD_MAX_BYTES`

Save the document `id` from the response.

Check processing status:

```bash
curl -i "http://127.0.0.1:8000/api/v1/documents/<DOCUMENT_ID>/status?workspace_id=<WORKSPACE_ID>" \
  -b cookies.txt
```

The status is one of:

- `pending`
- `processing`
- `ready`
- `failed`

In synchronous mode, status processing completes during the upload request.
In background mode, poll this endpoint until the status becomes `ready` or `failed`.

## 14. Create a conversation

```bash
curl -i -X POST http://127.0.0.1:8000/api/v1/conversations \
  -b cookies.txt \
  -H "Content-Type: application/json" \
  -H "X-CSRF-Token: $csrf_token" \
  -d '{
    "workspace_id": "<WORKSPACE_ID>",
    "title": "Document questions"
  }'
```

Save the conversation `id`.

## 15. Ask a grounded question

Non-streaming:

```bash
curl -i -X POST http://127.0.0.1:8000/api/v1/chat/completions \
  -b cookies.txt \
  -H "Content-Type: application/json" \
  -H "X-CSRF-Token: $csrf_token" \
  -d '{
    "workspace_id": "<WORKSPACE_ID>",
    "conversation_id": "<CONVERSATION_ID>",
    "question": "Summarize the uploaded document",
    "document_ids": ["<DOCUMENT_ID>"]
  }'
```

The response contains:

- the generated answer
- citation document IDs
- chunk IDs
- page numbers
- provider/model metadata
- token usage

If no relevant chunks are retrieved, the backend returns an insufficient-context response
instead of calling the LLM.

## 16. Use streaming chat

Streaming responses use Server-Sent Events:

```bash
curl -N -X POST http://127.0.0.1:8000/api/v1/chat/stream \
  -b cookies.txt \
  -H "Content-Type: application/json" \
  -H "X-CSRF-Token: $csrf_token" \
  -d '{
    "workspace_id": "<WORKSPACE_ID>",
    "conversation_id": "<CONVERSATION_ID>",
    "question": "What are the main topics?",
    "document_ids": ["<DOCUMENT_ID>"]
  }'
```

Stable event names:

- `citations`
- `token`
- `done`
- `error`

Each event contains a JSON `data:` line.

Example frontend JavaScript:

```javascript
const response = await fetch("/api/v1/chat/stream", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "X-CSRF-Token": csrfToken,
  },
  credentials: "include",
  body: JSON.stringify({
    workspace_id: workspaceId,
    conversation_id: conversationId,
    question,
  }),
});

const reader = response.body.getReader();
const decoder = new TextDecoder();

while (true) {
  const { done, value } = await reader.read();
  if (done) break;

  const frames = decoder.decode(value).split("\n\n").filter(Boolean);
  for (const frame of frames) {
    const eventLine = frame
      .split("\n")
      .find((line) => line.startsWith("event: "));
    const dataLine = frame
      .split("\n")
      .find((line) => line.startsWith("data: "));

    if (!eventLine || !dataLine) continue;

    const eventName = eventLine.slice("event: ".length);
    const data = JSON.parse(dataLine.slice("data: ".length));
    console.log(eventName, data);
  }
}
```

## 17. Optional: use Bearer tokens

API tools can use a bearer access token instead of cookies, but this project primarily
uses HttpOnly cookies for browser security.

For a bearer call:

```bash
curl -H "Authorization: Bearer <ACCESS_TOKEN>" \
  http://127.0.0.1:8000/api/v1/users/me
```

Never place refresh-token cookies or access JWTs in browser JavaScript or local storage.

## 18. List and manage conversations

List conversations:

```bash
curl -G "http://127.0.0.1:8000/api/v1/conversations" \
  -b cookies.txt \
  --data-urlencode "workspace_id=<WORKSPACE_ID>"
```

Get a conversation:

```bash
curl "http://127.0.0.1:8000/api/v1/conversations/<CONVERSATION_ID>?workspace_id=<WORKSPACE_ID>" \
  -b cookies.txt
```

List messages:

```bash
curl "http://127.0.0.1:8000/api/v1/conversations/<CONVERSATION_ID>/messages?workspace_id=<WORKSPACE_ID>" \
  -b cookies.txt
```

Delete a conversation:

```bash
curl -i -X DELETE \
  "http://127.0.0.1:8000/api/v1/conversations/<CONVERSATION_ID>?workspace_id=<WORKSPACE_ID>" \
  -b cookies.txt \
  -H "X-CSRF-Token: $csrf_token"
```

Deleting requires the workspace `owner` or `admin` role.

## 19. Docker Compose alternative

Docker Compose runs PostgreSQL, Redis, Qdrant, migration, API and worker services.

Set a password in the shell:

```bash
export POSTGRES_PASSWORD="change-this-local-password"
```

Make sure `.env` contains the matching local configuration or use Docker Compose environment
overrides for database, Redis and Qdrant.

Start the database and supporting services:

```bash
POSTGRES_PASSWORD="$POSTGRES_PASSWORD" docker compose up -d postgres redis qdrant migrate
```

Start API and worker:

```bash
POSTGRES_PASSWORD="$POSTGRES_PASSWORD" docker compose up -d api worker
```

Check service status:

```bash
docker compose ps
```

Stop the stack:

```bash
docker compose down
```

Do not remove named volumes unless you intentionally want to delete database, Redis or
Qdrant data:

```bash
# Destructive; requires explicit confirmation and separate backup.
docker compose down -v
```

## 20. Background worker mode

Set:

```dotenv
DOCUMENT_PROCESSING_MODE=background
```

Start Redis and the Celery worker:

```bash
brew services start redis
uv run celery -A documind.workers.app:celery_app worker --loglevel=INFO
```

Uploads are queued for background ingestion. Poll the document status endpoint until processing
is complete.

## 21. Common problems

### PostgreSQL connection refused

```bash
brew services restart postgresql@17
pg_isready -h localhost -p 5432
uv run python scripts/init_database.py
```

Confirm `.env` contains the same password used for the PostgreSQL role.

### Role `documind` does not exist

Run:

```bash
uv run python scripts/init_database.py
```

The script creates the role and database only when missing.

### Alembic migration errors

Confirm database connectivity:

```bash
uv run alembic current
uv run alembic upgrade head
```

Do not delete migration files or recreate the database unless you intentionally want to discard
local data.

### CSRF validation failed

For browser/cookie requests:

1. Log in first.
2. Read `documind_csrf` from the cookie jar or browser cookies.
3. Send it again as `X-CSRF-Token`.
4. Use an origin listed in `CORS_ORIGINS`.

For a bearer-token API client, send `Authorization: Bearer <access-token>` and no CSRF header.

### 401 unauthorized

The access cookie or bearer token is missing, expired or invalid. Log in again or call refresh.

### 409 conflict

The email or workspace slug is already used.

### 403 forbidden

The user is not a workspace member or lacks the required role.

### Qdrant connection failed

```bash
docker ps
docker start documind-qdrant
curl http://localhost:6333/healthz
```

Confirm `QDRANT_URL=http://localhost:6333` in `.env`.

### Document stays `pending`

With synchronous mode, restart the FastAPI server and inspect logs.
With background mode, confirm Redis and the Celery worker are running.

## 22. Useful development commands

```bash
uv run ruff check .
uv run mypy src
uv run pytest
uv run alembic check
uv run pip-audit
```

Start the API:

```bash
uv run uvicorn documind.main:app --host 0.0.0.0 --port 8000 --reload
```

Start the background worker:

```bash
uv run celery -A documind.workers.app:celery_app worker --loglevel=INFO
```

## 23. Local development checklist

Before starting, confirm:

- PostgreSQL is running
- Redis is running for authentication throttling/background jobs
- Qdrant is running
- `.env` exists
- `JWT_SIGNING_KEY` is set
- `DATABASE_URL` has the correct role and password
- migrations are applied
- provider keys are set for embedding and chat
- the backend is running on port `8000`

If all items are complete, open Swagger at <http://127.0.0.1:8000/docs> and start with
register, login, workspace creation and document upload.
