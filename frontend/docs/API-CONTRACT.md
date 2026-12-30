# Frontend-to-FastAPI API contract

The live FastAPI OpenAPI document is the source of truth:

- OpenAPI: `http://localhost:8000/openapi.json`
- Swagger UI: `http://localhost:8000/docs`
- ReDoc: `http://localhost:8000/redoc`

Generated TypeScript contracts are in `src/types/api/openapi.ts`. Handwritten
endpoint registries and clients must use these generated types rather than
duplicate API interfaces.

Regenerate the contracts while the backend is running:

```bash
npm run types:api
```

## Endpoint groups

The backend currently implements health, readiness, authentication, users,
workspaces, documents, chat, and conversations endpoints. The canonical paths
and HTTP methods are centralized in `src/lib/api/endpoints.ts`.

No endpoint outside that registry is approved by the Next.js BFF.

## Authentication

The backend uses HttpOnly access and refresh cookies plus a readable
`documind_csrf` double-submit cookie:

- Access cookie: `documind_access`
- Refresh cookie: `documind_refresh`
- CSRF cookie: `documind_csrf`
- Unsafe mutations require `X-CSRF-Token` to match the CSRF cookie.
- Login and registration are exempt from the CSRF middleware.
- Bearer authorization bypasses the cookie CSRF check.

Browser requests use `credentials: "include"` and go through the same-origin
Next.js BFF. The BFF forwards cookies and CSRF/request headers and preserves
`Set-Cookie` responses.

Browser-facing paths use `/api/backend/v1/...`. The route handler maps that
namespace to the corresponding `/api/v1/...` FastAPI endpoint. It rejects paths
outside the centralized endpoint registry and rejects unapproved HTTP methods.
It never accepts an arbitrary upstream URL.

## Request correlation

- Incoming `X-Request-ID` values are accepted when valid.
- The frontend generates a UUID when no valid ID exists.
- The BFF forwards `X-Request-ID` to FastAPI.
- FastAPI returns `X-Request-ID` on responses.

## Streaming

`POST /api/v1/chat/stream` returns `text/event-stream`. The backend emits SSE
event names including `citations`, `token`, `done`, and `error`. Event payloads
contain `text`, and may contain `citations`, `usage`, `provider`, or `model`.
The OpenAPI 200 response does not currently declare an SSE schema, so the SSE
payload shape is documented from the verified backend implementation and must
not be replaced with invented fields.

## Error responses

The backend's runtime application error shape is:

```json
{
  "code": "string",
  "message": "string",
  "request_id": "optional string",
  "details": "optional object"
}
```

FastAPI also exposes HTTP 422 validation details. These runtime error shapes are
normalized by `src/lib/api/errors.ts`. They are not duplicated as generated
API schemas because the live OpenAPI document does not currently declare them
under named components.

## Contract gaps

- The OpenAPI `/chat/stream` 200 response has an empty schema; SSE frames must
  be validated during streaming implementation.
- OpenAPI does not declare cookie authentication security schemes or
  `Set-Cookie` responses; cookie behavior is documented from verified backend
  implementation.

## Authentication contract

The verified frontend authentication flow is documented in
[AUTHENTICATION.md](./AUTHENTICATION.md).
