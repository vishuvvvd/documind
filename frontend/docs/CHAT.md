# Chat interface

## Verified backend contract

The chat interface uses only:

```text
POST /api/v1/chat/completions
```

The request contains `workspace_id`, `conversation_id`, `question`, and
`document_ids`. The response contains `conversation_id`, `answer`, `citations`,
`provider`, `model`, and `usage`.

## Message persistence

The FastAPI RAG pipeline persists the user question and assistant answer before
returning `ChatResponse`. After a completion, the frontend invalidates and
refetches the verified conversation-message history API.

## Selected document context

The interface lists ready workspace documents and allows selecting document IDs.
It refreshes the workspace document list while uploads are pending or processing,
so newly ready documents become available without reloading the chat. Deleted or
no-longer-ready documents are removed from the selection. When none are selected,
`document_ids` is an empty array and the backend retrieval behavior decides from
the workspace. No document IDs are invented.

The active chat exposes the existing conversation delete flow. Successful
deletion navigates to the workspace conversation list; backend authorization
errors are shown in the confirmation dialog.

## Citations

Citations are rendered only from the live `ChatResponse.citations` or persisted
assistant-message citations. Each source link points to the document detail route
and includes `page` only when `page_numbers` contains a value.

## Markdown safety

All assistant Markdown is rendered with `react-markdown`, `remark-gfm`, and
`rehype-sanitize`. Raw HTML is skipped. Sanitized links are not allowed to execute
unsafe schemes. Document content and model output are treated as untrusted.

## Provider metadata

Provider and model values are displayed only when they are meaningful and not
`none` or `unknown`. The frontend does not hardcode a provider or model.

## Streaming

Streaming chat uses `POST /api/v1/chat/stream` through the same-origin BFF with
`credentials: "include"`. The browser supplies `X-CSRF-Token` from the readable
CSRF cookie; the BFF forwards HttpOnly authentication cookies.

The incremental reader never buffers the full response. It parses SSE frames
across arbitrary `TextDecoder` chunks and supports LF and CRLF boundaries,
multiple events per chunk, incomplete frames and malformed payloads.

Backend event payloads are:

- `citations`: `{ text?, citations[] }`
- `token`: `{ text }`
- `done`: `{ text?, usage?, provider?, model? }`
- `error`: `{ text }`

Streaming uses `AbortController`. Component unmount and browser navigation abort
the request. Completed and interrupted assistant text is preserved by FastAPI
conversation history and refreshed through TanStack Query after stream completion.
