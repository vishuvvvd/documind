# Schema design

The PostgreSQL schema is workspace-oriented. Most documents and conversations
have a `workspace_id`; memberships connect users with workspaces and carry a
role. Messages are ordered within a conversation. Application queries use
workspace predicates so IDs alone do not grant access.

## Design choices visible in the models

- UUID primary keys are used across domain tables.
- Creation/update times use timezone-aware timestamps.
- Document processing state and provider details are stored as metadata JSONB.
- Message citations and provider/usage metadata use JSONB.
- Files are referenced by storage provider/reference rather than saved as
  binary column values.
- Refresh tokens are opaque to the browser and only their SHA-256 hashes are
  stored.
- Enum-like values such as role and status are constrained with SQL checks.
- Pagination/filtering indexes include common workspace and timestamp
  combinations.

These are observations from the current models, not guarantees that all future
queries or new tables follow the same design. See
[tables and columns](tables-and-columns.md) and
[indexes and constraints](indexes-and-constraints.md).
