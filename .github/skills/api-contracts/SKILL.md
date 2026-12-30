name: api-contracts description: Generate, maintain and validate TypeScript API contracts using the actual FastAPI OpenAPI specification.
API Contract Management
Source

FastAPI OpenAPI is the authoritative contract.

Requirements
Generate TypeScript types from the actual OpenAPI document.
Never manually duplicate generated API interfaces.
Keep generated files separate from handwritten code.
Document the generation command.
Document the OpenAPI source.
Avoid modifying generated files manually.
Validation

Verify:

Request body types.
Response types.
Optional fields.
Nullable fields.
Enums.
Error responses.
Query parameters.
Path parameters.
Multipart schemas.
Change Management

When the backend contract changes:

Retrieve updated OpenAPI.
Compare contract changes.
Regenerate TypeScript types.
Identify affected feature services.
Update tests.
Document breaking changes.

Never silently adapt the frontend to an unverified backend assumption.