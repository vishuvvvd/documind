# API design

## Contract source

FastAPI generates OpenAPI from endpoint/request/response schemas. The
frontend's generated definitions are under
`frontend/src/types/api/openapi.ts`; exported aliases are in
`frontend/src/types/api/index.ts`. `npm run types:api` fetches the running
backend's `/openapi.json`. `frontend/src/lib/api/endpoints.ts` is the
centralized path/method registry used by the browser client and BFF allowlist.

## Current frontend API operations

| Group | Registered operations |
| --- | --- |
| Health | `GET /api/v1/health`, `GET /api/v1/ready` |
| Auth | Register, login, refresh, logout, current user |
| Users | Current user read/update |
| Workspaces | Create/list/get/update/add member |
| Documents | Multipart upload, list, get, delete, status |
| Chat | Completion and SSE stream |
| Conversations | Create/list/get/delete/list messages |

Exact concrete parameter names/types are defined by FastAPI and the generated
OpenAPI type file. The registry supplies template paths and TypeScript
associations; it does not replace server validation.

## Request rules

- Browser calls are same-origin `/api/backend/v1/...` and use cookies.
- Query/path values are encoded by shared helpers.
- Mutating browser requests include CSRF and request-ID headers.
- JSON requests use `application/json`; upload is multipart and lets the
  browser provide the boundary.
- Chat streams use `Accept: text/event-stream`; the BFF returns the body
  stream without JSON parsing.
- Errors normalize to `ApiError` with status/code/request ID.
- BFF paths and methods are restricted to the approved registry.

## Missing capability note

The API registry must only reflect actual FastAPI paths. If a desired operation
is not exposed by the backend, document it as missing instead of inventing an
endpoint or request field. There is no MCP endpoint in the current API.

See [API integration in the frontend guide](../front-end-learning-notes.md#6-api-calling-and-backend-integration).
