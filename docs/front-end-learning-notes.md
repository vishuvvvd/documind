# Frontend learning notes

This guide starts with browser basics and follows the actual DocuMind web
application through rendering, state, API calls, authentication, and streaming
chat. Source paths are relative to the repository root.

## Contents

1. [Frontend fundamentals](#1-frontend-fundamentals)
2. [Next.js project structure](#2-nextjs-project-structure)
3. [Application startup and rendering](#3-application-startup-and-rendering)
4. [React fundamentals](#4-react-fundamentals)
5. [State management](#5-state-management)
6. [API calling and backend integration](#6-api-calling-and-backend-integration)
7. [Logging and monitoring](#7-logging-and-monitoring)
8. [Authentication and authorization](#8-authentication-and-authorization)
9. [Forms and validation](#9-forms-and-validation)
10. [UI and styling](#10-ui-and-styling)
11. [Routing and navigation](#11-routing-and-navigation)
12. [Environment and configuration](#12-environment-and-configuration)
13. [Running and debugging](#13-running-and-debugging-the-frontend)
14. [Complete execution flow](#14-complete-frontend-execution-flow)
15. [Glossary](#15-glossary)

## 1. Frontend fundamentals

The **frontend** is the part people see and use in a browser. It displays
pages, accepts input, and sends requests to the backend.

- **HTML** describes page structure: headings, buttons, forms, and regions.
- **CSS** describes visual presentation: colors, spacing, layout, and
  responsive behavior.
- **JavaScript** runs browser behavior, such as responding to a button click.
- **TypeScript** adds checked types to JavaScript. DocuMind uses strict
  TypeScript to catch many mistakes before the code runs.
- **React** builds interfaces from reusable components and updates the page
  when their state changes.
- **Next.js** builds on React with routing, server rendering, server-only
  modules, and a production build system.

React is the UI library; Next.js is the application framework around it.
DocuMind uses Next.js 16 with the **App Router** and React 19. When someone
opens the site, Next.js matches the URL to a route, renders its layout/page,
and may make server-side requests. Interactive controls run as client
components after the browser loads them.

The browser does not call FastAPI directly. It calls a same-origin Next.js
route (`/api/backend/v1/...`); Next.js forwards only approved API operations to
the backend. This keeps the backend address and non-public configuration on
the server.

## 2. Next.js project structure

| Path | Purpose |
| --- | --- |
| `frontend/src/app/` | App Router pages, nested layouts, loading/error boundaries, and route handlers |
| `frontend/src/components/` | Shared app shell, feedback components, and UI primitives |
| `frontend/src/features/` | Feature-oriented code for auth, workspaces, documents, conversations, chat, and dashboard |
| `frontend/src/lib/api/` | Central endpoint registry, browser/server API clients, and normalized errors |
| `frontend/src/lib/env/` | Runtime configuration parsing and server/client environment boundaries |
| `frontend/src/lib/logger/` | Browser/server logging, redaction, and error serialization |
| `frontend/src/lib/observability/` | Browser/server tracing and metrics |
| `frontend/src/types/api/` | OpenAPI-generated contracts and project type exports |
| `frontend/src/styles/` | Global Tailwind/theme CSS |
| `frontend/src/tests/` | Vitest unit and component tests |
| `frontend/tests/e2e/` | Playwright end-to-end tests, if present |
| `frontend/package.json` | Package versions and runnable commands |
| `frontend/tsconfig.json` | Strict TypeScript compiler and `@/` alias setup |
| `frontend/next.config.ts` | Next.js standalone output and development/build options |

The feature directories group UI components, API services, hooks, schemas, and
types around one capability. For example, document-specific behavior is in
`frontend/src/features/documents/`; it does not belong in the generic UI
library.

The App Router maps these files to URLs:

| Route file | URL |
| --- | --- |
| `src/app/page.tsx` | `/` (redirects to `/dashboard`) |
| `src/app/(auth)/login/page.tsx` | `/login` |
| `src/app/(auth)/register/page.tsx` | `/register` |
| `src/app/(protected)/dashboard/page.tsx` | `/dashboard` |
| `src/app/(protected)/workspaces/page.tsx` | `/workspaces` |
| `src/app/(protected)/workspaces/[workspaceId]/page.tsx` | `/workspaces/{workspaceId}` |
| `src/app/(protected)/workspaces/[workspaceId]/documents/page.tsx` | `/workspaces/{workspaceId}/documents` |
| `src/app/(protected)/workspaces/[workspaceId]/documents/[documentId]/page.tsx` | `/workspaces/{workspaceId}/documents/{documentId}` |
| `src/app/(protected)/workspaces/[workspaceId]/conversations/page.tsx` | `/workspaces/{workspaceId}/conversations` |
| `src/app/(protected)/workspaces/[workspaceId]/conversations/[conversationId]/page.tsx` | `/workspaces/{workspaceId}/conversations/{conversationId}` |

Parenthesized directories such as `(auth)` are **route groups**: they organize
layouts without adding a segment to the public URL.

## 3. Application startup and rendering

1. `npm run dev` starts Next.js in development; `npm run build` creates a
   production build.
2. `src/app/layout.tsx` is the root layout. It loads the Geist fonts, global
   styles, theme provider, React Query provider, tooltip provider, and toaster.
3. A route's `page.tsx` provides the route content. Dynamic route segments and
   search parameters are passed to that page.
4. Shared layouts wrap child pages. The protected layout reads cookies on the
   server, checks `/api/v1/auth/me`, and either renders `AppShell`, starts
   session recovery on a `401`, or redirects on a `403`.
5. Server Components render non-interactive content on the server. Files with
   `"use client"` opt into browser state, event handlers, and browser APIs.
6. Client Components query data, handle input, and update their local/query
   state; React then re-renders the affected UI.
7. `Link` and the Next.js router navigate without a full document reload.

The protected route group has a `loading.tsx` skeleton and an `error.tsx`
boundary with a retry action. Root rendering and provider composition are in
`frontend/src/app/layout.tsx`; session guarding is in
`frontend/src/app/(protected)/layout.tsx`.

## 4. React fundamentals

A **component** is a reusable function that returns JSX, React's
HTML-like syntax. **Props** are values passed from a parent. **State** is
component data that changes over time. When state changes, React re-runs the
component to produce the updated UI.

| React concept | Meaning | Actual project use |
| --- | --- | --- |
| `useState` | Local state for an interactive component | Composer text, mobile menu, and upload progress |
| `useEffect` | Synchronize with something external after rendering | Session recovery and abort cleanup |
| `useRef` | Keep a mutable reference without forcing a render | Focus chat textarea and hold `AbortController` |
| Custom hook | Reusable function that combines React hooks and app behavior | `useDocumentList`, `useConversationMessages`, and `useCreateWorkspace` |
| Event handler | Function called for a browser action | `sendQuestion`, form submit, file drop |
| Conditional rendering | Show different JSX based on data/status | Loading/error/empty/success states |
| List key | Stable identity for each rendered item | Document/message rows use record IDs |

DocuMind does not use `useReducer`, `useMemo`, or `useCallback` in its feature
code. React Context is present inside the shared form UI primitive and is also
used internally by installed providers; the app does not build its business
state around a custom global context.

## 5. State management

**State** is information that can change while the page is open. Three useful
categories are:

- **Local UI state:** temporary values used by one component, such as the
  current question text or whether a menu is open.
- **Server state:** data whose source of truth is the API, such as messages,
  workspaces, and document status.
- **Shared provider state:** a service object available to a component tree,
  such as the single TanStack Query client.

### What this application uses

`QueryProvider` in `frontend/src/components/query-provider.tsx` creates one
TanStack Query `QueryClient` for the mounted application. The root layout
provides it. Feature hooks in `frontend/src/features/*/hooks.ts` define query
keys, call services, and invalidate or update cached data after mutations.

For example, `useDocumentList()` caches a paginated document result under a
key containing the query. When `useUploadDocument()` succeeds, it stores the
new detail result and invalidates document-list queries. TanStack Query refetches
stale data; components reading those keys re-render with the new result.

`ChatPanel` uses local `useState` for the in-progress question and streamed
text, while `useConversationMessages()` uses an infinite query for persisted
messages. The backend remains the source of truth for completed chat history.

No Redux, Redux Toolkit, Zustand, or SWR store was found. Avoid describing
TanStack Query's cache as a replacement for all local state: it is primarily
used for server state, while small transient UI values stay local to
components.

### Example data flow

1. `useDocumentList(query)` asks React Query for the cache entry associated
   with that workspace/filter.
2. Its query function calls `listDocuments()` in the document service.
3. `browserApiRequest()` fetches from the BFF.
4. The result is placed into the query cache and rendered by
   `DocumentList`.
5. Upload succeeds; `useUploadDocument()` updates document detail and
   invalidates list entries.
6. React Query refetches the list, and React renders the updated list.

## 6. API calling and backend integration

### Contract, service, client, and BFF

The API contract originates from FastAPI's OpenAPI schema. The generated
TypeScript file is `frontend/src/types/api/openapi.ts`; `types/api/index.ts`
exports the generated types. Regenerate it with the package script
`npm run types:api`, which reads `http://localhost:8000/openapi.json`. Feature
code should consume these exported types rather than creating a second
handwritten API contract.

`frontend/src/lib/api/endpoints.ts` is the centralized registry of approved
methods and path templates. Feature service files construct typed path
parameters, query values, and request bodies. For example,
`conversation-service.ts` uses `apiEndpoints.conversations.messages` with a
conversation ID and workspace/offset/limit query values.

`browserApiRequest()` in `frontend/src/lib/api/client.ts` uses the browser
Fetch API. It adds `Accept`, a validated/generated `X-Request-ID`, cookies,
and a CSRF header for mutating requests; encodes path/query parameters; parses
JSON/text responses; and normalizes API errors. It applies a timeout and
attempts a shared one-time session refresh on `401`, then retries the original
request. There is no Axios client or interceptor chain.

The browser-facing URL is same-origin `/api/backend/v1/...`. The route handler
`frontend/src/app/api/backend/[...path]/route.ts` converts it to the backend
`/api/v1/...` route and verifies that both path and method exist in the
endpoint registry. It forwards only selected headers and preserves response
headers including `Set-Cookie` and `X-Request-ID`; it never takes an arbitrary
upstream host from the browser.

Server Components use `serverApiRequest()` or `serverApiFetch()` in
`frontend/src/lib/api/server-client.ts`. These call the server-only
`BACKEND_INTERNAL_URL`. File upload has a dedicated XHR implementation so it
can report progress and send multipart data without manually setting a
boundary. SSE chat uses `browserApiStream()` and leaves the response body as a
stream.

### Error, cancellation, and loading behavior

`ApiError` records status, stable code, request ID, and optional details.
`ApiNetworkError` and `ApiTimeoutError` distinguish transport failures from
server responses. Feature components use loading, error, and empty states;
TanStack Query exposes these statuses. Requests can receive an `AbortSignal`;
chat cancellation and upload cancellation use `AbortController`.

### End-to-end example: load conversation messages

1. `ChatPanel` calls `useConversationMessages(workspaceId, conversationId)`.
2. The hook calls `listConversationMessages()` in
   `features/conversations/conversation-service.ts`.
3. The service adds `workspace_id`, `offset`, and `limit` to the centralized
   conversation messages endpoint.
4. `browserApiRequest()` builds `/api/backend/v1/conversations/{id}/messages`,
   adds credentials and request correlation headers, then fetches it.
5. The BFF validates the path/method and calls backend
   `GET /api/v1/conversations/{conversation_id}/messages`.
6. FastAPI checks the user and workspace, queries the message repository, and
   serializes a page.
7. The BFF passes status, JSON, cookies, and request ID back.
8. The client normalizes errors or returns typed data; React Query caches it;
   `ChatPanel` renders the messages.

The server API base URL and cookie boundary are covered in
[API design](LLD/api-design.md) and [authentication](Security/authentication.md).

## 7. Logging and monitoring

`clientLogger` writes development trace/debug/info messages to the browser
console and always allows warnings; in production it suppresses the lower
levels. It redacts sensitive values. Its error method deliberately prints a
generic message rather than the supplied error. Server logs use Pino with
redaction and structured API/proxy failure events. Next.js `error.tsx` provides
a protected-route UI boundary, and `instrumentation.ts` records request
failures.

OpenTelemetry code can collect API request duration/outcome, browser errors,
and Web Vitals. The browser sends OTLP only through the same-origin
`/api/telemetry/v1/{signal}` route; the route restricts signal names, origin,
content type, payload size, and collector destination. Existing Grafana setup
is documented in [observability-guide.md](observability-guide.md).

**Configuration caveat observed in source:** `parseClientEnvironment()` in
`frontend/src/lib/env/schema.ts` declares telemetry inputs, but its current
`safeParse()` call passes only the app URL and environment. Therefore the
exported browser `OTEL_ENABLED` value currently resolves to `false` and its
sampling value to `1`, even if public telemetry inputs are supplied. The
server-side SDK has a separate path. Do not assume browser telemetry is
enabled until that implementation is corrected and verified. This docs-only
task does not change source code.

Do not log cookies, authorization headers, passwords, tokens, API keys, prompts,
document contents, or full user-submitted text. Use request IDs and trace IDs
to correlate safe metadata instead.

## 8. Authentication and authorization

1. `LoginForm` validates input with Zod and React Hook Form, then calls
   `loginUser()`.
2. The browser client sends credentials to the same-origin BFF with
   `credentials: "include"`.
3. FastAPI returns access/refresh values as HttpOnly cookies and a separate
   readable CSRF cookie. JavaScript does not read or store access/refresh
   tokens; there is no localStorage token storage.
4. The protected server layout reads request cookies and calls `/auth/me`.
   Authenticated pages render inside `AppShell`.
5. A `401` enters `SessionRecoveryGate`, which attempts `/auth/me` with the
   automatic refresh-and-retry path. An invalid/expired session redirects to
   login. Network errors show a retry UI instead of silently logging the user
   out.
6. Mutations include the CSRF token header; logout calls the logout endpoint
   and navigates to `/login`.
7. Backend authorization, not the frontend, decides whether a user has access
   to a workspace or role-restricted action.

Relevant frontend files: `features/auth/auth-service.ts`,
`features/auth/components/login-form.tsx`,
`features/auth/components/session-recovery-gate.tsx`,
`app/(protected)/layout.tsx`, `components/app-shell.tsx`, and
`lib/api/client.ts`. The backend owns cookie issuance, token verification,
refresh rotation, and roles; see [Security](Security/README.md).

## 9. Forms and validation

The project uses React Hook Form for form state and Zod for schemas, connected
through `@hookform/resolvers/zod`. `loginSchema` checks a valid email and
12-to-1024-character password; workspace and conversation schemas validate
their names, slug, role, or title. The backend validates again because
frontend validation can be bypassed.

`FormField` and related UI components expose labels and messages; form errors
are attached to fields or rendered with `role="alert"`. Async submit buttons
use React Hook Form's submitting state. File selection has its own validation
for allowed extensions/MIME, non-empty content, and a 25 MiB limit before the
server repeats validation.

Inputs are controlled through React Hook Form's field bindings; the UI
component is reusable but feature schemas remain under `features/*/schemas.ts`.

## 10. UI and styling

- Tailwind CSS v4 utilities are loaded from `src/styles/globals.css`.
- Shared UI primitives under `src/components/ui/` use the shadcn-style
  component pattern and Radix UI primitives; feature components compose them.
- `next-themes` provides light/dark/system theme behavior, controlled by
  `ThemeProvider` and `ThemeToggle`.
- Lucide supplies icons; Sonner supplies toast notifications.
- CSS custom properties define semantic colors, spacing, and radius; layouts
  use responsive utility classes.
- Semantic HTML and accessible labels, live regions, button names, and
  `aria-current`/`aria-pressed` are used in interactive areas.

No CSS Modules or styled-components usage was found in the feature code.

## 11. Routing and navigation

Next.js creates routes from `src/app/**/page.tsx`; `[workspaceId]`,
`[documentId]`, and `[conversationId]` are dynamic path segments. Nested
layouts apply shared rendering and route protection. The root `/` redirects to
`/dashboard`; that protected route checks session state. `AppShell` uses
`Link`, `usePathname`, `useSearchParams`, and the router to navigate among
workspaces, documents, and conversations while retaining selected workspace
context.

`loading.tsx` provides a loading skeleton. `error.tsx` catches errors from the
protected segment and offers `reset()` retry. These are distinct from
TanStack Query's per-request loading/error states.

## 12. Environment and configuration

The server/client schemas live in `frontend/src/lib/env/schema.ts`.
`server.ts` is marked `server-only`; it reads server-side variables. The
browser module intentionally exposes only `NEXT_PUBLIC_` configuration.

| Variable | Scope and purpose |
| --- | --- |
| `NEXT_PUBLIC_APP_URL` | Public app origin used by client/server URL construction |
| `BACKEND_INTERNAL_URL` | Server-only FastAPI base URL used by the BFF and server API client |
| `APP_ENV`, `NODE_ENV` | Environment selection |
| `LOG_LEVEL` | Server log verbosity |
| `OTEL_SERVICE_NAME`, `OTEL_EXPORTER_OTLP_ENDPOINT`, `OTEL_TRACES_SAMPLE_RATE`, `OTEL_METRICS_EXPORT_INTERVAL_MS` | Server-side telemetry configuration |
| `NEXT_PUBLIC_OTEL_ENABLED`, `NEXT_PUBLIC_OTEL_TRACES_SAMPLE_RATE` | Intended public browser telemetry controls; see the source caveat in [logging](#7-logging-and-monitoring) |

Local schema defaults are the localhost web and backend URLs. Production
requires valid app and backend URLs. `NEXT_PUBLIC_` values are shipped to the
browser and must never contain secrets. Provider keys belong only in the
backend/server environment. This guide does not inspect local `.env` files or
publish secret values.

`next.config.ts` enables standalone output. The frontend Dockerfile builds
with Node 22 and runs the standalone Next.js server. Keep public build-time
settings separate from private runtime variables.

## 13. Running and debugging the frontend

### Prerequisites and development

The frontend Dockerfile uses Node.js 22; `frontend/package-lock.json` is used
with npm. From the repository root:

```bash
cd frontend
npm ci
npm run dev
```

Open `http://localhost:3000`. Configure the server-side backend URL through
your local environment setup; never put backend/provider secrets in
`NEXT_PUBLIC_` values. The corresponding variable names and defaults are
listed in [environment configuration](Deployment/environment-configuration.md).

### Build and checks

```bash
npm run lint
npm run typecheck
npm run test
npm run test:component
npm run test:e2e
npm run build
```

The scripts are defined in `frontend/package.json`. Vitest runs the configured
unit/component test glob. Playwright uses Chromium, a local Next dev server,
and records a trace on failure. E2E execution requires the relevant browser
dependencies already installed; do not install packages as part of reading
this guide.

### Browser debugging

1. Open browser developer tools and inspect Console errors.
2. In Network, inspect the `/api/backend/v1/...` request, status, request ID,
   and response payload. Do not copy cookies or credentials into issue
   trackers.
3. Check the BFF's server logs for a proxy/network error, then backend logs
   using the same request ID.
4. For chat, confirm the response content type is `text/event-stream`; the UI
   distinguishes cancellation, malformed events, provider error events, and
   network interruption.
5. Check whether the API is reachable directly at the development backend
   health/readiness URL, without changing browser API calls to bypass the BFF.

## 14. Complete frontend execution flow

Example: ask a question in a conversation.

1. The user types into the `ChatPanel` textarea. Local `useState` holds the
   draft; Enter sends, while Shift+Enter adds a line.
2. `sendQuestion()` creates an `AbortController`, clears prior errors, and
   calls `streamChatCompletion()` with workspace, conversation, question, and
   selected ready-document IDs.
3. `browserApiStream()` serializes JSON, adds request ID/CSRF/auth cookies,
   and fetches the approved chat stream path through the BFF.
4. The BFF allows the registered `POST /api/v1/chat/stream` route and
   forwards it to FastAPI.
5. FastAPI authenticates the user and runs `RAGPipeline.stream_answer()`;
   retrieved source passages and the configured model produce streamed
   events. The assistant reply is persisted.
6. The BFF returns the streaming body without converting it to JSON.
7. `SSEParser` buffers partial network chunks, parses event boundaries, and
   validates `citations`, `token`, `done`, and `error` payloads.
8. `ChatPanel` appends tokens into local UI state and displays citations.
   When the stream ends, it refetches persisted message history through
   TanStack Query.
9. React renders the finished conversation from server data.

This path is diagrammed in [frontend architecture](diagrams/frontend-architecture.md)
and [API lifecycle](diagrams/api-request-lifecycle.md).

## 15. Glossary

| Term | Meaning |
| --- | --- |
| App Router | Next.js routing system based on the `src/app` directory |
| BFF | Backend-for-frontend; server proxy between browser and FastAPI |
| Client Component | React component allowed to use browser state and event handlers |
| Component | Reusable unit of UI |
| Hook | React function that adds state or reusable component behavior |
| JSX | HTML-like syntax returned by React components |
| OpenAPI | Machine-readable API contract produced by FastAPI |
| Query cache | TanStack Query's local cache of server responses |
| Server Component | Component rendered on the server unless it opts into client behavior |
| State | Data that can change and cause UI to re-render |
| TypeScript | JavaScript with static type checking |
| Zod | Runtime schema library used here to validate forms and stream payloads |
