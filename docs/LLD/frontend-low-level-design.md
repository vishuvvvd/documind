# Frontend low-level design

## Rendering

`src/app/layout.tsx` loads global fonts/styles and providers. Public auth pages
are inside `(auth)`; dashboard/workspace routes are inside `(protected)`.
`(protected)/layout.tsx` reads cookies server-side and requests `/auth/me`
before returning `AppShell`.

## Feature pattern

Each feature usually contains components, service methods, hooks, and optional
schemas/types. Components own presentation and local interactions. A hook
defines React Query keys/query functions/mutation cache updates. A service
calls the shared API client with an endpoint from the central registry.

## State and network

`QueryProvider` creates one `QueryClient`; workspace, document, and
conversation hooks cache server data. `useState` holds transient values (for
example `ChatPanel` draft/token text). `browserApiRequest()` handles normal
JSON APIs; `browserApiUpload()` uses XHR progress; `browserApiStream()` returns
the unconsumed Fetch response for SSE parsing.

## Error and accessibility states

Feature screens explicitly render loading, error/retry, empty, and data states.
The app uses semantic elements, labels, `role="alert"`/`role="status"`,
`aria-live`, and keyboard behavior in forms/chat.

See the [component design](component-design.md) for the chat and upload
examples.
