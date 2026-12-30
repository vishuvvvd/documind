name: fastapi-integration description: Integrate DocuMind AI Next.js frontend with the actual existing FastAPI backend without inventing API behavior.
FastAPI Integration
Source of Truth

The actual FastAPI implementation and OpenAPI specification are authoritative.

Development backend:

http://localhost:8000

OpenAPI:

http://localhost:8000/openapi.json

Discovery Procedure

Before implementation:

Retrieve OpenAPI.
Inspect relevant endpoint definitions.
Inspect request models.
Inspect response models.
Inspect status codes.
Inspect authentication requirements.
Inspect CSRF behavior.
Inspect error formats.
Inspect multipart requirements.
Inspect streaming behavior.
Contract Rules

Never invent:

Endpoint names.
HTTP methods.
Request fields.
Response fields.
Pagination formats.
Membership roles.
Cookie names.
Logout endpoints.
Refresh endpoints.
SSE payload structures.
Implementation
Generate TypeScript contracts from OpenAPI.
Centralize endpoint definitions.
Use the BFF for browser requests.
Normalize API errors.
Propagate request IDs.
Handle timeouts and network failures.
Backend Unavailable

If the backend is unavailable:

Do not fabricate types.
Do not fabricate API behavior.
Document missing information.
Stop contract-dependent implementation.
Documentation

Maintain a frontend/backend API integration document describing verified operations and known gaps.