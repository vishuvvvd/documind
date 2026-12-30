# DocuMind frontend

The DocuMind frontend is a Next.js application. It provides authentication,
workspaces, document upload and search, conversations and streaming AI chat.

## Before you begin

Install:

- Node.js 22 LTS
- npm 10 or newer
- Docker Desktop, if you want to run the full project with Docker

The FastAPI backend must run at `http://localhost:8000` for local development.

## Run the frontend

```bash
cd frontend
cp .env.example .env.local
npm ci
npm run dev
```

Open http://localhost:3000.

The first page redirects to the login or dashboard experience. Create an account
at http://localhost:3000/register, then sign in at http://localhost:3000/login.

## Environment values

Development defaults:

```env
NEXT_PUBLIC_APP_URL=http://localhost:3000
BACKEND_INTERNAL_URL=http://localhost:8000
APP_ENV=development
LOG_LEVEL=info
```

Do not place backend provider API keys or authentication secrets in
`NEXT_PUBLIC_*` variables.

## Create a workspace and upload a document

1. Sign in.
2. Open `Workspaces`.
3. Select `Create workspace`.
4. Enter a name and lowercase slug.
5. Open `Documents`.
6. Choose or drag in a PDF, DOCX or TXT file.

Upload limit: 25 MiB.

Use the search box and status filter on the Documents page to find documents.

## Ask questions

1. Open `Conversations`.
2. Create a conversation.
3. Optionally select ready documents.
4. Enter a question and press Enter.
5. Press Shift+Enter to insert a line break.

## Quality checks

```bash
npm run lint
npm run typecheck
npm run test
npm run test:e2e
npm run build
```

## Docker

Build the independent frontend image:

```bash
npm run docker:build
```

Run it:

```bash
docker run --rm --publish 3000:3000 \
  --env NEXT_PUBLIC_APP_URL=http://localhost:3000 \
  --env BACKEND_INTERNAL_URL=http://localhost:8000 \
  documind/frontend:latest
```

When Docker runs the frontend and backend as separate containers, use the
backend container's Docker network hostname instead of `localhost`.

See [DEPLOYMENT.md](./DEPLOYMENT.md) for production and rollback procedures.
