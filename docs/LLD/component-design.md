# Component design

## Chat

`ChatPanel` loads conversation metadata/messages and ready documents through
feature hooks. It stores the draft, selected document IDs, pending question,
streamed text, citations, and error locally. `sendQuestion()` creates an
`AbortController`, calls `streamChatCompletion()`, appends token events, shows
citations, and refetches saved history when the stream ends.

`SSEParser` buffers partial network chunks, splits SSE frames, parses JSON,
validates event-specific Zod schemas, and reports malformed frames. The BFF
does not convert this response to JSON. Assistant Markdown is rendered with
`rehype-sanitize` and raw HTML is skipped.

## Document uploader

`DocumentUploader` validates one selected/dropped file, uploads through the
document hook with progress callback and abort signal, and renders progress,
cancel, success, or error feedback. The server repeats file validation; client
checks are only user experience, not a security boundary.

## Query-backed lists

`useWorkspaceList`, `useDocumentList`, and `useConversationList` own stable
query keys. Mutations update detail caches or invalidate lists to refresh
server data. Document statuses poll every two seconds while records are
pending/processing; conversation message pages load incrementally.

## Shared UI and accessibility

`components/ui/` contains reusable form, button, dialog, menu, select, and
feedback primitives. Feature components supply labels and content. Loading
and error states use semantic status/alert roles; interactive controls provide
keyboard and accessible labels.
