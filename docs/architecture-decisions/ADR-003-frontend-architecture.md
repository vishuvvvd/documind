# ADR-003: Frontend architecture

- **Status:** Inferred from implementation; no formal decision record found.
- **Date:** Not established.

## Context and problem

The UI needs server-rendered routes for session checks and page composition,
plus client-side interaction for forms, upload progress, cached data, and chat
streaming.

## Decision observed

The application uses Next.js App Router, React Server Components by default,
and `"use client"` components where browser state or event handlers are
required. Code is organized by feature. TanStack Query owns API-backed server
state; component state owns transient UI values.

## Alternatives considered

- Pages Router.
- A client-only React SPA.
- A global Redux/Zustand store for all data.

No evidence establishes that these alternatives were formally evaluated.

## Reasons and trade-offs

App Router layouts provide route composition and server-side session checks.
Feature grouping keeps related services/hooks/forms together. Server/client
boundaries and query-cache invalidation add concepts developers must learn.

## Consequences

- Keep server-only configuration in server modules.
- Add client directives only where browser interactivity is needed.
- Keep OpenAPI-derived API types in `src/types/api/`.
- Do not duplicate query/server state in a second store without a clear need.

## Relevant source

- `frontend/src/app/layout.tsx`
- `frontend/src/app/(protected)/layout.tsx`
- `frontend/src/components/query-provider.tsx`
- `frontend/src/features/`
- `frontend/src/lib/api/`
