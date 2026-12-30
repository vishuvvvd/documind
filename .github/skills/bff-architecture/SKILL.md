name: bff-architecture description: Implement secure Next.js Backend-for-Frontend proxy routes between the browser and FastAPI.
Backend-for-Frontend Architecture
Request Flow

Browser → Next.js BFF → FastAPI.

Requirements
Use Next.js Route Handlers.
Keep backend URLs server-only.
Restrict forwarding to approved /api/v1 routes.
Validate HTTP methods.
Preserve query parameters.
Forward request cookies.
Forward CSRF headers.
Forward request IDs.
Preserve Set-Cookie responses.
Preserve relevant content types.
Handle multipart uploads.
Avoid hop-by-hop headers.
Avoid arbitrary upstream URL forwarding.
Streaming
Forward ReadableStream responses directly.
Never buffer complete SSE responses.
Preserve SSE headers.
Support cancellation.
Handle upstream failures.
Error Handling
Preserve appropriate upstream status codes.
Return safe errors.
Never expose internal backend URLs.
Never expose sensitive exception details.
Logging

Log method, route, status, duration and request ID.

Never log credentials, cookies, CSRF values or request bodies.