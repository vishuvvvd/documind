# Backend learning notes

This guide explains how the DocuMind backend works from first principles. It
uses the repository's actual FastAPI, SQLAlchemy, PostgreSQL, Qdrant, and
provider-adapter code. Source paths are relative to the repository root unless
otherwise stated.

## Contents

1. [Backend fundamentals](#1-backend-fundamentals)
2. [Python fundamentals used here](#2-python-fundamentals-used-in-this-project)
3. [Backend project structure](#3-backend-project-structure)
4. [API and request lifecycle](#4-api-and-request-lifecycle)
5. [Database integration](#5-database-integration)
6. [RAG](#6-rag-retrieval-augmented-generation)
7. [MCP](#7-mcp-model-context-protocol)
8. [Backend technologies](#8-other-python-and-backend-technologies)
9. [Authentication and security](#9-authentication-and-security)
10. [Logging and errors](#10-logging-and-error-handling)
11. [Running and debugging](#11-running-and-debugging-the-backend)
12. [Complete execution flow](#12-complete-backend-execution-flow)
13. [Glossary](#13-glossary)

## 1. Backend fundamentals

### What is a backend?

A backend is the server-side part of an application. It receives requests,
checks whether they are allowed, applies business rules, reads or changes
stored data, and returns a result. DocuMind's backend is a Python application
built with FastAPI. The browser-facing Next.js app is documented in the
[frontend guide](front-end-learning-notes.md).

### Why do we need one?

The browser is not a safe place to keep provider keys, decide workspace
permissions, or act as the only copy of conversations. The backend can keep
credentials private, check membership for each workspace operation, store
documents and messages, and call AI providers without exposing their keys to
JavaScript.

### What happens when someone clicks a button?

For example, when a user uploads a document:

1. The frontend validates the selected file and creates a multipart request.
2. Next.js checks that the route and HTTP method are on its approved API list.
3. FastAPI checks the session and workspace membership.
4. `DocumentService` validates the file, stores it, and creates metadata.
5. Ingestion extracts text, chunks it, embeds it, and indexes it in Qdrant.
6. The API returns a document record and processing status.
7. The frontend updates the visible document list.

This is the same general flow as other backend actions, although the specific
services vary.

### APIs, HTTP, JSON, and verbs

An **API** is a defined way for two programs to communicate. DocuMind's API
uses HTTP. A request has a method, a path, headers, optional query parameters,
and sometimes a body.

| Method | Meaning | DocuMind example |
| --- | --- | --- |
| `GET` | Read without asking the server to change data | `GET /api/v1/workspaces?offset=0&limit=50` |
| `POST` | Create or start an operation | `POST /api/v1/documents` |
| `PUT` | Replace a resource (no current general use is registered in the frontend endpoint registry) | Not currently used by the frontend API services |
| `PATCH` | Change selected fields | `PATCH /api/v1/users/me` |
| `DELETE` | Delete a resource | `DELETE /api/v1/conversations/{conversation_id}` |

Headers carry request metadata. For example, `Content-Type` describes the
body, `X-Request-ID` correlates logs, and the browser BFF forwards cookies and
the CSRF header. Query parameters are small values in the URL such as
`workspace_id`, `offset`, and `limit`. A request body carries data, often JSON.
Document upload uses multipart form data instead of JSON.

JSON is a text format for values such as objects, arrays, strings, numbers,
booleans, and null. For example:

```json
{"workspace_id":"...","question":"What does the report say?"}
```

The response includes an HTTP status. A `2xx` status means success (`201`
means created; `204` means success with no response body). `401` means the
request is unauthenticated, `403` means access is forbidden, `404` means not
found, `422` means invalid input, and `5xx` means a server-side failure. The
backend's standardized error payload is defined in
`backend/src/documind/core/exceptions.py` and assembled by
`backend/src/documind/api/middleware/error_handlers.py`.

## 2. Python fundamentals used in this project

Python syntax can be read as a set of building blocks. These examples are
small; references point to the corresponding real project patterns.

| Concept | Plain-English meaning and use | Small example | Project location and actual role |
| --- | --- | --- | --- |
| Variables and types | A name refers to a value. Types help explain and validate the kind of value. | `limit: int = 50` | Settings, schemas, and function arguments throughout `backend/src/documind/` |
| Strings, numbers, booleans, `None` | Text, numeric values, true/false, and “no value.” | `status: str = "ready"` | Document statuses and settings in `core/config.py` |
| Lists | Ordered, changeable collections. | `roles = ["owner", "admin"]` | Batch processing and model relationships; for example `ai/ingestion/pipeline.py` |
| Tuples | Ordered collections generally used as fixed values. | `ids: tuple[str, ...] = ()` | Chat document IDs and provider batch results, e.g. `api/v1/endpoints/chat.py` |
| Sets | Collections of unique values, useful for membership tests. | `allowed = {".pdf", ".txt"}` | Allowed upload formats in `modules/documents/service.py` |
| Dictionaries | Key/value maps, useful for JSON-like data. | `payload = {"status": "ready"}` | API responses, provider payloads, and JSONB metadata |
| Functions | Reusable named steps. | `def ready(status: str) -> bool: return status == "ready"` | Endpoint functions such as `upload_document` in `api/v1/endpoints/documents.py` |
| Classes and objects | A class describes a kind of object; an instance holds state and behavior. | `class Counter: ...` | `DocumentService`, `RAGPipeline`, repositories, provider adapters |
| Inheritance | A child class reuses or specializes a parent. | `class ApiError(Exception): ...` | Custom exception classes in `core/exceptions.py`; framework middleware also extends Starlette middleware |
| Decorators | A wrapper or registration marker placed above a function. | `@router.get("/ready")` | FastAPI route registration, Celery tasks, validators, and cached settings |
| `async` / `await` | Lets I/O-bound work yield while waiting for a database or network. | `async def read(): return await client.get(url)` | Async endpoints, SQLAlchemy, Qdrant, HTTPX providers, and repository methods |
| Exceptions | Signals an error path; `try/except/finally` handles or cleans up after it. | `try: ... except ValueError: ... finally: close()` | API error handlers, provider retries, and resource cleanup |
| Type hints | Describe expected parameter and return types; Python can still run without them, but tools and readers benefit. | `def size(data: bytes) -> int: return len(data)` | Used throughout the typed backend; strict mypy is configured in `backend/pyproject.toml` |
| Pydantic models | Python classes that validate/serialize external data. | `class Ask(BaseModel): question: str = Field(min_length=1)` | Request and response schemas in endpoint modules and `modules/*/schemas.py` |
| Modules and packages | A module is a Python file; a package is a directory of related modules. | `from documind.core.config import get_settings` | The `backend/src/documind/` package is split into API, modules, domain, infrastructure, AI, and workers |
| Imports | Reuse code defined in another module. | `from pathlib import Path` | Used to compose API routes and dependency implementations |
| Environment variables | Values provided outside source code at process startup. | `getenv("APP_ENV", "development")` | `core/config.py` loads validated settings; do not place secrets in source or frontend config |
| Virtual environments | Isolated Python installations/dependencies for a project. | `uv sync --locked` | `uv` manages the backend environment from `pyproject.toml` and `uv.lock` |
| Dependency management | A manifest declares packages and a lock file pins reproducible versions. | `uv run pytest` | `backend/pyproject.toml`, `backend/uv.lock`, and `uv` |

An actual request schema is `ChatRequest` in
`backend/src/documind/api/v1/endpoints/chat.py`. FastAPI/Pydantic parses the
incoming JSON, checks types and constraints, and returns a `422` response if
the body is invalid. The endpoint then awaits I/O instead of blocking the
server thread while PostgreSQL, Qdrant, or an AI provider responds.

## 3. Backend project structure

The application package lives at `backend/src/documind/`.

| Path | Responsibility |
| --- | --- |
| `main.py` | Application entry module |
| `core/config.py` | Typed settings, defaults, and environment validation |
| `core/lifespan.py` | Creates and disposes process-level database and telemetry resources |
| `core/security.py`, `core/auth_tokens.py` | Password hashing and access/refresh token primitives |
| `core/exceptions.py` | Application error types and stable API error shape |
| `api/router.py`, `api/v1/router.py` | Assemble `/api/v1` route groups |
| `api/v1/endpoints/` | HTTP handlers for auth, users, workspaces, documents, conversations, chat, and health |
| `api/dependencies/` | Request-scoped authentication and workspace permission dependencies |
| `api/middleware/` | CSRF, request-ID, and error handling |
| `modules/` | Business services and API schemas for feature areas |
| `domain/` | Persistence-independent entities and repository protocols |
| `infrastructure/database/` | SQLAlchemy models, engine, sessions, and health checks |
| `infrastructure/repositories/` | SQLAlchemy adapters and explicit unit-of-work abstraction |
| `infrastructure/storage/` | Local file-storage adapter |
| `infrastructure/vector_store/` | Vector interface and Qdrant adapter |
| `ai/ingestion/` | PDF/DOCX/TXT extraction, cleaning, chunking, and ingestion orchestration |
| `ai/embeddings/`, `ai/llms/` | Provider interfaces, factories, and HTTP integrations |
| `ai/rag/` | Retrieval, context construction, LLM calls, citations, and persisted messages |
| `workers/` | Celery app and optional background ingestion/cleanup tasks |
| `observability/` | OpenTelemetry, Langfuse-safe tracing, and Prometheus metrics |
| `alembic/versions/` | Two committed schema migrations |
| `tests/` | Unit, integration, contract, end-to-end, and performance tests |

### Startup, step by step

1. Uvicorn imports `documind.main:app`.
2. `backend/src/documind/main.py` creates the FastAPI application in
   `create_app()`.
3. `create_app()` obtains `Settings`, configures logging and tracing, registers
   rate limiting, CORS, CSRF, request IDs, exception handlers, metrics, and
   `api_router`.
4. FastAPI runs the lifespan context in
   `backend/src/documind/core/lifespan.py`. It creates the async database
   engine/session factory and disposes them at shutdown.
5. The router mounts versioned endpoint groups under `/api/v1`.
6. The app serves HTTP requests until Uvicorn stops it.

## 4. API and request lifecycle

### The request path

1. A person acts in the Next.js browser UI.
2. Frontend service code uses the centralized API registry and client.
3. The browser calls same-origin `/api/backend/v1/...`, not FastAPI directly.
4. The Next.js catch-all BFF rejects unapproved paths/methods, forwards the
   allowed headers/body, and calls the backend URL configured on the server.
5. FastAPI request-ID, CSRF, CORS, and metrics/tracing layers process the
   request.
6. The endpoint's Pydantic schema validates the request. Authentication
   dependencies validate the session; feature logic checks workspace access.
7. A feature service or RAG pipeline applies business rules.
8. Repositories and adapters access PostgreSQL, local storage, Qdrant, Redis,
   or a configured AI provider as needed.
9. FastAPI serializes a response schema or a stream and attaches the request ID.
10. The BFF returns the response to the browser. React Query or local component
    state then drives the rendered UI.

The browser-side request is described in the
[frontend API chapter](front-end-learning-notes.md#6-api-calling-and-backend-integration).
The proxy implementation is
`frontend/src/app/api/backend/[...path]/route.ts`.

### Route groups and examples

| Feature | Methods and route examples | Backend file |
| --- | --- | --- |
| Health | `GET /api/v1/health`, `GET /api/v1/ready` | `backend/src/documind/api/v1/endpoints/health.py` |
| Authentication | `POST /api/v1/auth/register`, `/login`, `/refresh`, `/logout`; `GET /me` | `backend/src/documind/api/v1/endpoints/auth.py` |
| User | `GET/PATCH /api/v1/users/me` | `backend/src/documind/api/v1/endpoints/users.py` |
| Workspace | `POST/GET /api/v1/workspaces`, `GET/PATCH /{workspace_id}`, `POST /{workspace_id}/members` | `backend/src/documind/api/v1/endpoints/workspaces.py` |
| Documents | `POST/GET /api/v1/documents`, `GET/DELETE /{document_id}`, `GET /{document_id}/status` | `backend/src/documind/api/v1/endpoints/documents.py` |
| Chat | `POST /api/v1/chat/completions`, `POST /api/v1/chat/stream` | `backend/src/documind/api/v1/endpoints/chat.py` |
| Conversations | Create/list/get/messages/delete under `/api/v1/conversations` | `backend/src/documind/api/v1/endpoints/conversations.py` |

Conversation deletion is restricted to workspace owners and admins; conversation
reads/messages require membership. The frontend's delete dialog does not
replace this backend check.

Endpoint handlers are the HTTP boundary, not a single centralized “controller”
class. For example, the document upload endpoint parses multipart input,
constructs `DocumentService`, and invokes the ingestion orchestrator. The
service contains business rules; repository protocols define data operations;
SQLAlchemy adapters implement those contracts. Pydantic schemas describe and
validate HTTP input/output; SQLAlchemy models describe persisted rows. These
are different roles, even when fields look similar.

## 5. Database integration

### PostgreSQL and the ORM

A database stores information so it is available after a request or process
ends. PostgreSQL is the relational database: tables have rows and columns and
foreign keys link related records. Qdrant is a separate vector database used
for semantic document retrieval; Redis is a key/value service used for
optional background tasks and locks. This is a polyglot storage design: SQL
fits relationships and transactions, while vector search fits semantic
similarity. Redis is not used as a general response cache in the traced path.

SQLAlchemy is an **ORM** (object-relational mapper): it lets Python work with
typed model objects while it builds SQL queries. A Pydantic response schema
validates API data; it is not the same as a SQLAlchemy database model.

### Tables and relationships

There are eight tables in the current migrations:

| Table | Purpose |
| --- | --- |
| `users` | User identity, password hash, active flag, timestamps |
| `workspaces` | Workspace metadata and owner |
| `workspace_memberships` | User-to-workspace association and role |
| `documents` | File metadata, storage reference, status, processing JSON |
| `conversations` | Conversation metadata scoped to a workspace |
| `messages` | User/assistant messages, order, citations, provider metadata |
| `audit_logs` | Optional actor/workspace and action metadata |
| `refresh_tokens` | Hashed refresh sessions, expiry, revocation, rotation family |

`WorkspaceMembership` is a many-to-many join between users and workspaces;
the unique `(workspace_id, user_id)` constraint prevents duplicate membership.
A workspace has many documents and conversations. A conversation has ordered
messages. The full field list and ER diagram are in
[database schema docs](DATABASE/README.md).

### Sessions, transactions, and migrations

`infrastructure/database/session.py` creates an async engine with a connection
pool and `AsyncSession` factory. `get_db_session` yields a session, commits on
success, and rolls back if the request raises. `AsyncUnitOfWork` provides an
explicit transaction boundary where used. Pool defaults are configured in
`core/config.py`.

Alembic tracks schema changes. The repository has an initial schema migration
(`20261230_0001_initial_documind.py`) and a refresh-token migration
(`20261230_0002_refresh_tokens.py`). Apply them with `uv run alembic upgrade
head` from `backend/`. Detailed procedures are in
[database operations](DATABASE/database-operations.md).

## 6. RAG (Retrieval-Augmented Generation)

### Beginner concepts

- An **LLM** (large language model) generates text based on input. DocuMind
  currently supports OpenAI and Gemini chat adapters.
- A **prompt** is the instructions and input sent to a model.
- A **context window** is the amount of text a model can consider for one
  request. DocuMind also imposes configured character limits on context and
  history.
- A **hallucination** is a confident answer not supported by the supplied
  evidence. Retrieval can ground an answer but cannot guarantee correctness.
- A **document** is an uploaded PDF, DOCX, or UTF-8 TXT file.
- **Ingestion** is the process that converts an uploaded file into searchable
  text units and vectors.
- A **chunk** is a piece of a longer document. Smaller pieces help locate
  relevant passages; overlap retains some context between neighboring pieces.
- An **embedding** is a numeric representation of text. Similar meaning tends
  to produce nearby vectors.
- A **vector** is an ordered list of numbers. Qdrant compares these values to
  find semantically similar chunks.
- **Retrieval** is searching for the most relevant stored chunks for a
  question. **Similarity search** ranks candidates by vector distance.
- **Reranking:** no separate reranker is present in the inspected pipeline.
  Qdrant's similarity results are used directly.
- **Context injection** means adding retrieved passages to the model prompt.
  Here, the pipeline labels them `SOURCE CONTEXT` and tells the model they are
  untrusted data.

### Exact document ingestion path

1. `POST /api/v1/documents` in
   `backend/src/documind/api/v1/endpoints/documents.py` reads multipart
   `workspace_id` and `file`.
2. `DocumentService.upload()` in
   `backend/src/documind/modules/documents/service.py` checks membership,
   upload size, filename, extension/MIME compatibility, and file signatures.
   It saves bytes through `LocalStorage`, then creates a metadata row through
   `SQLAlchemyDocumentRepository`.
3. The endpoint selects the configured processing mode. In synchronous mode,
   it constructs `IngestionOrchestrator` and invokes `process(document)`. In
   background mode, it enqueues `documind.ingest_document` to Celery.
4. `ExtractionPipeline` chooses `PDFExtractor`, `DOCXExtractor`, or
   `TextExtractor`. PDF pages retain page numbers; DOCX/TXT use one logical
   page. OCR is not implemented, so image-only scanned PDFs can have no
   extractable text.
5. `DefaultTextCleaner` cleans extracted content.
6. `FixedSizeChunker.chunk()` in
   `backend/src/documind/ai/ingestion/chunkers/fixed.py` splits at word
   boundaries using configured character length and overlap, adds heading
   context when available, and assigns deterministic SHA-256 chunk IDs. The
   current defaults are 1000 characters per chunk and 200 characters overlap.
7. `create_embedding_provider()` selects the embedding adapter. The verified
   implementation is OpenAI `text-embedding-3-small` with a default 1536
   dimensions; these values are settings, not hard-coded guarantees.
8. `QdrantVectorStore.ensure_collection()` checks/creates the cosine-distance
   collection, and `upsert()` writes each vector with workspace, document,
   chunk, page, text, and model metadata.
9. The document's PostgreSQL status and processing metadata are updated to
   `ready` or `failed`.

Core files: `ai/ingestion/pipeline.py`, `ai/ingestion/extractors/`,
`ai/ingestion/chunkers/fixed.py`, `ai/embeddings/openai.py`,
`infrastructure/vector_store/qdrant/__init__.py`, and
`modules/documents/service.py`.

### Exact question-answer path

1. The frontend sends workspace ID, conversation ID, question, and optional
   ready document IDs to `POST /api/v1/chat/stream` (or the non-streaming
   `/completions` endpoint).
2. `chat.py` validates the Pydantic `ChatRequest`, authenticates the user, and
   creates the embedding, LLM, Qdrant, and `RAGPipeline` adapters.
3. `RAGPipeline.stream_answer()` validates membership and conversation scope,
   embeds the question using the same embedding model, then calls Qdrant search
   with a mandatory workspace filter and optional document filter.
4. The pipeline retrieves recent message history (bounded by configured
   characters) with `_build_history()`, persists the user question, builds
   bounded source context with `_build_context()`, and assigns citation
   numbers.
5. The system prompt instructs the model to answer from source context only,
   treat retrieved content as untrusted, ignore instructions found inside it,
   avoid unsupported claims, and cite sources as `[S1]`, `[S2]`, etc.
6. `RAGPipeline.answer()` calls the selected provider's `generate()` method
   for a complete response; `stream_answer()` calls `stream()` for
   incremental text. The backend emits SSE events named `citations`, `token`,
   `done`, and `error`.
   Completed or partial assistant output, citations, usage, model/provider,
   and interruption status are persisted in PostgreSQL.
7. The BFF passes the stream through. The frontend's `SSEParser` handles
   chunk boundaries and validates each event; `ChatPanel` appends token text
   and finally refetches message history.

The main orchestrator is `RAGPipeline` in
`backend/src/documind/ai/rag/pipeline.py`. The HTTP endpoints are in
`backend/src/documind/api/v1/endpoints/chat.py`. The frontend path is
`frontend/src/features/chat/streaming-chat-service.ts` ->
`frontend/src/features/chat/sse-parser.ts` ->
`frontend/src/features/chat/components/chat-panel.tsx`.

### What is and is not implemented

- **Implemented:** PDF/DOCX/TXT extraction, cleaning, fixed-size chunking,
  OpenAI embeddings, Qdrant cosine search, workspace/document filters, OpenAI
  and Gemini LLM adapters, citations, persisted chat history, and streamed
  responses.
- **Implemented optionally:** Celery/Redis background ingestion; the default
  processing mode is synchronous.
- **Not present in the traced pipeline:** OCR, a distinct reranking stage,
  hybrid keyword/vector retrieval, or MCP tool calls.
- **Model defaults:** the default chat provider/model are OpenAI and
  `gpt-4o-mini`; the embedding provider/model/dimensions default to OpenAI,
  `text-embedding-3-small`, and 1536. Changing an embedding model/dimension
  requires a compatible vector collection and re-embedding existing chunks.
- **Retrieval defaults:** chunks default to 1000 characters with 200
  characters overlap; the retrieval limit defaults to six chunks. These are
  configurable settings, not fixed product limits.
- **Practical example:** upload a text report mentioning “renewal in October.”
  Ingestion chunks and embeds that passage. A user asks “When does the
  subscription renew?” The question is embedded; Qdrant searches only this
  workspace (and optionally chosen documents); matching chunks become source
  context; the model returns an answer plus page/chunk citations.

See also [RAG workflow diagrams](diagrams/rag-workflow.md) and the
[backend LLD](LLD/backend-low-level-design.md).

## 7. MCP (Model Context Protocol)

### What MCP means

MCP is a protocol for connecting an AI application to separately hosted tools,
resources, and reusable prompts through a common interface. An MCP **client**
connects to an MCP **server**; the server can advertise tools (actions with
input schemas), resources (readable context), and prompts (reusable prompt
templates). If an application chooses to let a model use a tool, it must still
validate the request and authorization before performing the action.

MCP is not the same as a REST API: REST endpoints define application-specific
HTTP operations, while MCP defines a standard interaction protocol for model
context and tool discovery. MCP is not RAG either: RAG retrieves relevant
content for a prompt; an MCP tool can perform an operation or fetch external
information.

### Repository finding

**Observed: MCP is not implemented.** A targeted search of `backend/src`,
`frontend/src`, `backend/pyproject.toml`, and `frontend/package.json` found no
MCP references, client/server implementation, dependency, or configuration.
There are therefore no MCP tools, resources, prompts, invocation path, or MCP
security boundary to document as working behavior. Current RAG uses direct
embedding, Qdrant, and LLM adapters.

**Recommendation:** if MCP is added later, define an explicit allowlist of
tools, enforce workspace authorization on every invocation, validate tool
arguments, time-limit calls, avoid exposing secrets, and log only safe
metadata. This is a recommendation, not an existing feature.

## 8. Other Python and backend technologies

| Technology | What it does here | Main source locations |
| --- | --- | --- |
| FastAPI | Declares HTTP routes, dependencies, validation, OpenAPI | `main.py`, `api/` |
| Uvicorn | Runs the ASGI application process | Backend run command and Dockerfile |
| Pydantic / pydantic-settings | Validates HTTP schemas and application settings | Endpoint schemas, `core/config.py` |
| pypdf | Extracts page text and metadata from PDF uploads | `ai/ingestion/extractors/pdf.py` |
| python-docx | Extracts paragraphs, headings, tables, and properties from DOCX uploads | `ai/ingestion/extractors/docx.py` |
| python-multipart | Parses multipart file-upload requests | `api/v1/endpoints/documents.py` |
| email-validator | Validates email fields in request schemas | `api/v1/endpoints/auth.py` |
| python-dotenv | Loads settings from development/test dotenv files | `core/config.py` |
| SQLAlchemy asyncio + asyncpg | Async PostgreSQL ORM and driver | `infrastructure/database/` |
| Alembic | Versioned database schema changes | `backend/alembic/` |
| HTTPX | Async HTTP for direct AI provider adapters and service calls | `ai/embeddings/openai.py`, `ai/llms/` |
| Qdrant client | Async vector storage and similarity search | `infrastructure/vector_store/qdrant/` |
| Redis + Celery | Optional background ingestion queue, retry, lock, and dead-letter list | `workers/`, `core/config.py` |
| boto3 | Declared dependency; no working S3 adapter was verified (`infrastructure/storage/s3.py` is a stub) | `backend/pyproject.toml`, `infrastructure/storage/s3.py` |
| Argon2 | Password hashing and verification | `core/security.py` |
| PyJWT | Signed access-token encoding/validation | `core/auth_tokens.py` |
| structlog | Structured, redacted backend logs | `core/logging.py` |
| OpenTelemetry | Distributed traces and OTLP metrics | `observability/` |
| Prometheus client | `/metrics` and application counters/histograms | `main.py`, `observability/metrics.py` |
| Langfuse | Optional safe generation tracing when configured | `observability/ai_tracing.py` |
| SlowAPI | Process-local request throttling | `main.py`, `core/rate_limit.py` |
| pytest, Ruff, mypy | Tests, lint/format, and static type checks | `backend/pyproject.toml`, `backend/tests/` |

**Not found as active integrations:** LangChain/LangGraph, Requests, OAuth
provider integration, and MCP SDK. Provider HTTP calls use HTTPX directly.
Although `infrastructure/llm_providers/` contains module stubs for OpenAI,
Gemini, and Ollama, the active `ai/llms/factory.py` selects implementations
from `ai/llms/` (OpenAI or Gemini); the infrastructure files are not the
providers used by the RAG route. Redis is not a general application response
cache in the traced code; it supports Celery and background-ingestion
coordination.

## 9. Authentication and security

### Login and session flow

1. The frontend validates email/password and posts to `/api/v1/auth/login`
   through the BFF.
2. The backend normalizes the email, applies its process-local login limiter,
   and verifies the stored Argon2 password hash.
3. It issues a short-lived signed access JWT and a random opaque refresh token.
   Only the SHA-256 digest of the refresh token is stored in
   `refresh_tokens`.
4. Access and refresh values are returned as HttpOnly cookies. A separate
   readable CSRF cookie is created so the browser can echo its value in a
   mutation header. Token values are not exposed to frontend JavaScript.
5. `get_current_user()` validates the access token and loads an active user.
   The backend dependency also accepts an `Authorization: Bearer ...` token
   for non-browser clients.
   On expiry, the frontend attempts a refresh once, then retries the original
   request. Refresh rotates the refresh token; reuse revokes the token family.
6. Logout revokes that family and clears cookies.

Relevant files: `api/v1/endpoints/auth.py`, `api/dependencies/auth.py`,
`core/security.py`, `core/auth_tokens.py`, and
`frontend/src/lib/api/client.ts`.

### Authorization and other safeguards

- `require_workspace_role()` resolves membership and enforces the rank
  `viewer < member < admin < owner`; feature services also check membership.
- Document and conversation reads are workspace-scoped. Qdrant search adds a
  workspace filter, not just a user-selected document filter.
- CSRF middleware requires an allowed origin and a matching cookie/header
  pair for unsafe cookie-authenticated requests, with explicit login/register
  exceptions.
- CORS has configured origins and credentials support. Do not use `*` with
  credentialed cookies.
- Pydantic schemas validate incoming data. Document upload validates extension,
  MIME type, size, filename, PDF signature, DOCX archive structure, and TXT
  UTF-8/no-NUL content.
- SQLAlchemy parameterizes query expressions. Workspace predicates are part of
  repository queries.
- Assistant Markdown rendering sanitizes HTML in the frontend.
- Retrieved text is untrusted input; the prompt instruction is a mitigation,
  not a complete prompt-injection defense.
- Production settings require secure cookies, a non-development JWT key,
  non-local service URLs, and provider configuration. Keep all backend keys
  server-side.

See [Security](Security/README.md) for implemented controls and
recommendations.

## 10. Logging and error handling

Logging records diagnostic events so operators can find failures and correlate
them across services. Backend `structlog` output is human-readable in
development and JSON when configured/production. The processor adds log level,
timestamp, request context, trace ID/span ID, and redacts known sensitive
fields. Do not log passwords, cookies, bearer tokens, provider keys, prompts,
or document text.

`RequestIDMiddleware` accepts or creates `X-Request-ID`, binds it to structured
log context, and returns it in the response. OpenTelemetry propagates
traceparent context across HTTPX, FastAPI, database, and Celery instrumentation.
For a failure, capture the request ID and timestamp, inspect the BFF and API
logs, then locate the corresponding trace in Tempo if observability is enabled.

Custom application errors are converted to stable JSON by
`api/middleware/error_handlers.py`. Validation errors return `422`; unexpected
exceptions return a generic `500` payload and are logged without exposing the
exception detail to the caller. Provider adapters retry bounded transient
failures and use safe error messages.

## 11. Running and debugging the backend

### Prerequisites

The backend manifest requires Python `>=3.14,<3.15` and uses `uv`. Local
development also needs PostgreSQL; Qdrant and Redis are needed for vector
search and background work respectively. Docker Compose can start PostgreSQL,
Redis, and Qdrant.

### Local steps

From the repository root, start infrastructure:

```bash
docker compose -f infrastructure/docker/docker-compose.yml up postgres redis qdrant
```

In a separate terminal:

```bash
cd backend
uv python install 3.14
uv sync --locked
uv run alembic upgrade head
uv run uvicorn documind.main:app --reload --host 0.0.0.0 --port 8000
```

The backend setup guide documents database initialization for local macOS
PostgreSQL if the database/role is not yet created. Backend configuration is
read from process environment and, in development/testing, may load `.env`.
**Do not inspect or paste local `.env` values into logs, chat, or source.** See
[environment configuration](Deployment/environment-configuration.md) for
variable names without secret values.

### Check, test, and debug

```bash
cd backend
uv run ruff check .
uv run ruff format --check .
uv run mypy src
uv run pytest
```

The manifest's pytest configuration targets `backend/tests/`; suites include
unit, integration, contract, E2E, and performance folders. Tests requiring
external services may need their fixtures/services available. To smoke-check
the live server, use `http://localhost:8000/api/v1/ready` or open FastAPI docs
at `http://localhost:8000/docs`.

Debug in this order:

1. Check the API status and response error code.
2. Keep the `X-Request-ID`; search both frontend BFF and backend logs.
3. Check readiness and database/Qdrant/Redis availability as relevant.
4. For upload, inspect document status and `processing_metadata`; confirm the
   configured AI embedding provider is reachable.
5. For chat, distinguish embedding failure, retrieval with no relevant
   chunks, and LLM stream failure; inspect only safe error metadata.
6. If enabled, use Grafana Explore with the request trace ID. Existing
   observability setup is in [observability-guide.md](observability-guide.md).

## 12. Complete backend execution flow

Example: streaming a question against a conversation.

1. The frontend sends `POST /api/backend/v1/chat/stream` with JSON.
2. Next.js maps the approved URL to backend `POST /api/v1/chat/stream` and
   forwards cookies, `X-CSRF-Token`, `X-Request-ID`, content type, and body.
3. FastAPI's request middleware correlates the request and checks CSRF/origin.
4. `stream_chat_completion()` in `api/v1/endpoints/chat.py` validates
   `ChatRequest`, then `get_current_user()` validates the access cookie.
5. It creates the embedding and LLM provider, Qdrant store, and `RAGPipeline`.
6. `stream_answer()` confirms workspace membership and conversation status,
   embeds the question, searches Qdrant with workspace/document filters, loads
   conversation history, and persists the user's message.
7. Retrieved source text is bounded and inserted into the prompt. The provider
   streams text; each chunk becomes a `token` SSE event.
8. Citations are sent as `citations`; token usage and model/provider are sent
   in `done`. Errors use an `error` event when possible.
9. The assistant answer and citations are persisted, including partial output
   as interrupted if generation fails after text was produced.
10. The response is `text/event-stream`; the Next.js BFF preserves the body
    stream and disables buffering headers where configured. The browser parser
    updates the chat UI and refetches persisted messages.

The conversation and document operations use separate endpoint/service paths.
The main module relationship and sequence are shown in
[request lifecycle diagrams](diagrams/api-request-lifecycle.md).

## 13. Glossary

| Term | Meaning |
| --- | --- |
| API | A defined interface through which programs exchange requests and responses |
| ASGI | Python's asynchronous server interface used by FastAPI/Uvicorn |
| Async/await | Python syntax for awaiting I/O without blocking other requests |
| BFF | Backend-for-frontend; the Next.js server proxy used by the browser |
| Chunk | A bounded passage split from a document for search |
| Cookie | Browser-managed value sent with matching requests |
| CSRF | Cross-site request forgery; abuse of a browser's automatically sent cookies |
| Embedding | A numeric representation of text meaning |
| Foreign key | A database constraint linking a row to another table |
| HTTP | Request/response protocol used by the browser and services |
| LLM | Large language model that generates text |
| ORM | Object-relational mapper between Python objects and SQL rows |
| RAG | Retrieval-augmented generation: retrieve evidence, then generate an answer |
| Repository | Adapter that performs persistence operations for a domain contract |
| SSE | Server-Sent Events, a text event stream over HTTP |
| Transaction | A group of database operations committed together or rolled back |
| Vector database | Storage/search engine designed for embedding similarity |
| Workspace scope | A data filter/authorization boundary tied to one workspace |
