applyTo: "frontend/src/lib/api/,frontend/src/types/api/"
API Integration Instructions
FastAPI OpenAPI is the source of truth.
Generate TypeScript API contracts from OpenAPI.
Do not duplicate generated interfaces.
Do not invent endpoint names.
Do not invent request or response fields.
Centralize endpoint definitions.
Normalize API errors.
Propagate request IDs.
Apply request timeouts.
Handle multipart uploads correctly.
Preserve SSE streaming.
Use the BFF for browser-facing requests.
Document missing backend capabilities.