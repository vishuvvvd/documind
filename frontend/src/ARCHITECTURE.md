# Frontend architecture

## Responsibility boundaries

- `app/` contains App Router routes, layouts, route metadata and route-level loading or error UI.
- `components/` contains reusable presentation components that do not belong to one business feature.
- `features/` contains vertical modules for authentication, workspaces, documents, conversations, chat and dashboard behavior.
- `lib/` contains infrastructure services shared by features, including API communication, logging and error handling.
- `hooks/` contains reusable client hooks. Feature-specific hooks belong inside that feature.
- `types/` contains shared application types. Feature-specific types belong inside that feature.
- `styles/` contains global and Tailwind styles.
- `tests/` contains unit, integration and end-to-end test suites.

## Dependency direction

```text
app -> features -> lib
app -> components -> types
features -> components
features -> hooks
features -> lib
lib -> types
```

Rules:

1. React Server Components are the default.
2. Add a Client Component only for browser interactivity.
3. Browser code communicates with FastAPI only through the Next.js BFF.
4. Feature modules must not import another feature's implementation directly.
5. Shared API, logging and error behavior is centralized in `lib/`.
6. No module may introduce circular dependencies or unsafe `any` types.
