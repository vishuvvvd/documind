name: sse-streaming description: Implement resilient POST-based Server-Sent Events streaming for DocuMind AI chat.
SSE Streaming
Architecture

Use fetch POST requests through the same-origin BFF.

Do not use EventSource for POST-based chat requests.

Parser Requirements
Parse arbitrary network chunk boundaries.
Support LF and CRLF.
Support multiple frames per chunk.
Support incomplete frames.
Handle final incomplete frames according to the backend protocol.
Parse event names.
Parse multiline data fields correctly.
Validate JSON payloads.
Event Handling

Discover actual backend event schemas.

Known event names from the project guide:

citations
token
done
error

Never assume payload fields without inspecting the backend.

UI Behavior
Render tokens incrementally.
Render actual citations.
Prevent duplicated assistant messages.
Preserve completed responses.
Handle stream errors.
Handle AbortController cancellation.
Handle navigation and unmount.
Testing

Test fragmented frames, multiple events, malformed JSON, cancellation, interruption and error events.

Never buffer the entire stream before rendering.