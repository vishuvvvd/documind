# DocuMind

DocuMind is a private document workspace. You can create a workspace, upload PDF,
DOCX or TXT documents, search document lists, start conversations and ask
document-grounded questions.

The project has two independent applications:

```text
frontend/  Next.js website
backend/   FastAPI API
```

The browser does not call FastAPI directly. It sends requests to Next.js at
`/api/backend/v1/*`, and Next.js forwards approved requests to FastAPI.

## Fastest way to run everything

### 1. Install Docker Desktop

Install Docker Desktop and make sure Docker is running.

### 2. Start the project

From the repository root:

```bash
docker compose -f infrastructure/docker/docker-compose.yml up --build
```

Open:

- Website: http://localhost:3000
- FastAPI health: http://localhost:8000/api/v1/ready
- FastAPI documentation: http://localhost:8000/docs

Stop the project:

```bash
docker compose -f infrastructure/docker/docker-compose.yml down
```

To also remove database and vector data:

```bash
docker compose -f infrastructure/docker/docker-compose.yml down -v
```

## Run without Docker

### Requirements

- Node.js 22 LTS
- npm 10 or newer
- Python 3.14
- `uv`
- PostgreSQL
- Redis
- Qdrant

### Start infrastructure

```bash
docker compose -f infrastructure/docker/docker-compose.yml up postgres redis qdrant
```

This starts PostgreSQL, Redis and Qdrant only.

### Start the backend

In a first terminal:

```bash
cd backend
cp .env.example .env
uv python install 3.14
uv sync --locked
uv run uvicorn documind.main:app --reload --host 0.0.0.0 --port 8000
```

Backend API documentation is at http://localhost:8000/docs.

Database migrations are not yet included in this repository. Database table setup
must be completed before authentication and workspace features can work.

### Configure an AI provider

To use real chat answers, set at least one provider key in `backend/.env`, such
as `OPENAI_API_KEY`, and set `AI_PROVIDER`, `LLM_PROVIDER` and the matching model.
The chat UI will remain usable, but model responses require a valid provider
configuration.

Never put a backend provider key in frontend environment variables.

### Start the frontend

In a second terminal:

```bash
cd frontend
cp .env.example .env.local
npm ci
npm run dev
```

Open http://localhost:3000. The `/` route sends you to `/dashboard`; if you are
not signed in, the application redirects to `/login`.

## First-time application use

1. Open http://localhost:3000/register.
2. Enter a display name, email and password of at least 12 characters.
3. Sign in at http://localhost:3000/login.
4. Open `Workspaces` and create a workspace.
5. Open the workspace and select `Documents`.
6. Drag or choose a PDF, DOCX or TXT file.
7. Wait for its status to change to `ready`.

The file upload limit is 25 MiB. Invalid file types and oversized files are
rejected before upload.

## Search documents

Use the search box on the workspace Documents page. It searches document titles
and filenames through the backend document API.

Use the status filter to show pending, processing, ready or failed documents.
Open a document to see its processing status and details.

## Ask a question

1. Open `Conversations` from the workspace.
2. Create a conversation.
3. Optionally select one or more ready documents.
4. Type a question and press Enter.
5. Use Shift+Enter to add a new line.

Answers stream incrementally and preserve the conversation in the backend.
Citations link to the source document and page where available.

## Troubleshooting

### Port 3000 or 8000 is already in use

Stop the other process or change the published port.

```bash
docker ps
```

### Login redirects back to login

Verify:

- PostgreSQL is running.
- Database migrations/tables exist.
- `/api/v1/ready` returns 200.
- Browser cookies are accepted for localhost.
- `NEXT_PUBLIC_APP_URL=http://localhost:3000`.
- `BACKEND_INTERNAL_URL=http://localhost:8000` for local frontend development.

### Upload fails

Verify:

- The file is PDF, DOCX or UTF-8 TXT.
- The file is 25 MiB or smaller.
- You are a member of the selected workspace.
- PostgreSQL and local storage are available.

### Chat has no answer

Verify:

- The backend has an AI provider key.
- The provider model is valid.
- The selected documents have `ready` status.
- FastAPI logs do not contain provider configuration errors.

### Reset local containers

```bash
docker compose -f infrastructure/docker/docker-compose.yml down -v
docker compose -f infrastructure/docker/docker-compose.yml up --build
```

## Quality checks

Frontend:

```bash
cd frontend
npm run lint
npm run typecheck
npm run test
npm run test:e2e
npm run build
```

Backend:

```bash
cd backend
uv run ruff check .
uv run ruff format --check .
uv run mypy src
uv run pytest
```

## Documentation

- [Frontend README](frontend/README.md)
- [Frontend deployment](frontend/DEPLOYMENT.md)
- [Architecture](docs/architecture/HLD.md)
- [API contract](frontend/docs/API-CONTRACT.md)
- [Authentication](frontend/docs/AUTHENTICATION.md)
- [Documents](frontend/docs/DOCUMENTS.md)
- [Conversations](frontend/docs/CONVERSATIONS.md)
- [Chat](frontend/docs/CHAT.md)
