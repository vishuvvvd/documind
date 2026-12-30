# Database ER diagram

The diagram shows PostgreSQL relationships represented in the current
SQLAlchemy models and migrations. Qdrant vectors and stored file bytes are not
relational tables and are therefore omitted.

```mermaid
erDiagram
    USERS ||--o{ WORKSPACES : owns
    USERS ||--o{ WORKSPACE_MEMBERSHIPS : joins
    WORKSPACES ||--o{ WORKSPACE_MEMBERSHIPS : includes
    WORKSPACES ||--o{ DOCUMENTS : contains
    USERS o|--o{ DOCUMENTS : uploads
    WORKSPACES ||--o{ CONVERSATIONS : contains
    USERS o|--o{ CONVERSATIONS : creates
    CONVERSATIONS ||--o{ MESSAGES : has
    USERS o|--o{ MESSAGES : authors
    WORKSPACES o|--o{ AUDIT_LOGS : records
    USERS o|--o{ AUDIT_LOGS : acts
    USERS ||--o{ REFRESH_TOKENS : has
    REFRESH_TOKENS o|--o{ REFRESH_TOKENS : replaces

    USERS {
        uuid id PK
        varchar email UK
        varchar display_name
        varchar password_hash
        boolean is_active
        timestamptz created_at
        timestamptz updated_at
    }
    WORKSPACES {
        uuid id PK
        uuid owner_id FK
        varchar name
        varchar slug UK
        timestamptz created_at
        timestamptz updated_at
    }
    WORKSPACE_MEMBERSHIPS {
        uuid id PK
        uuid workspace_id FK
        uuid user_id FK
        varchar role
        timestamptz created_at
        timestamptz updated_at
    }
    DOCUMENTS {
        uuid id PK
        uuid workspace_id FK
        uuid uploaded_by_id FK
        varchar title
        varchar original_filename
        varchar mime_type
        bigint size_bytes
        varchar storage_provider
        varchar storage_reference
        varchar checksum_sha256
        varchar status
        jsonb processing_metadata
        varchar error_message
        timestamptz created_at
        timestamptz updated_at
    }
    CONVERSATIONS {
        uuid id PK
        uuid workspace_id FK
        uuid created_by_id FK
        varchar title
        varchar status
        timestamptz created_at
        timestamptz updated_at
    }
    MESSAGES {
        uuid id PK
        uuid conversation_id FK
        uuid author_id FK
        varchar role
        text content
        integer sequence
        jsonb citations
        jsonb metadata
        timestamptz created_at
    }
    AUDIT_LOGS {
        uuid id PK
        uuid workspace_id FK
        uuid actor_id FK
        varchar action
        varchar resource_type
        uuid resource_id
        varchar ip_address
        jsonb metadata
        timestamptz created_at
    }
    REFRESH_TOKENS {
        uuid id PK
        uuid user_id FK
        varchar token_hash UK
        uuid family_id
        timestamptz expires_at
        timestamptz revoked_at
        uuid replaced_by_id FK
        timestamptz created_at
    }
```

Full constraints and indexes are listed in
[tables and columns](../DATABASE/tables-and-columns.md) and
[indexes and constraints](../DATABASE/indexes-and-constraints.md).
