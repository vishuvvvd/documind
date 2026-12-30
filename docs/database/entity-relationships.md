# Entity relationships

```mermaid
erDiagram
    USERS ||--o{ WORKSPACES : owns
    USERS ||--o{ WORKSPACE_MEMBERSHIPS : joins
    WORKSPACES ||--o{ WORKSPACE_MEMBERSHIPS : includes
    WORKSPACES ||--o{ DOCUMENTS : contains
    USERS o|--o{ DOCUMENTS : uploads
    WORKSPACES ||--o{ CONVERSATIONS : contains
    USERS o|--o{ CONVERSATIONS : creates
    CONVERSATIONS ||--o{ MESSAGES : contains
    USERS o|--o{ MESSAGES : authors
    WORKSPACES o|--o{ AUDIT_LOGS : scopes
    USERS o|--o{ AUDIT_LOGS : acts
    USERS ||--o{ REFRESH_TOKENS : owns
    REFRESH_TOKENS o|--o{ REFRESH_TOKENS : replaces
```

## Cardinality in simple terms

- No one-to-one relationship is defined by the inspected model mappings.
- A user can own workspaces. `workspaces.owner_id` points to `users.id`.
- Users and workspaces have a many-to-many membership relation through
  `workspace_memberships`; each pair can appear only once.
- A workspace can contain multiple documents and conversations.
- A conversation can contain many ordered messages.
- A user may be retained as an uploader, creator, or author; those actor
  foreign keys are nullable and use `SET NULL` on user deletion.
- Audit events may outlive a user or workspace reference; their optional FKs
  use `SET NULL`.
- A user has refresh-token rows. A token can refer to its replacement through
  `replaced_by_id`; rotation family IDs group related sessions but are not an
  FK.

See the [ER diagram](../diagrams/database-er-diagram.md) for field-level
details.
