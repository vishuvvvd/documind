# Indexes and constraints

## Primary and unique keys

- Every table has a UUID primary key.
- `users.email`, `workspaces.slug`, and `refresh_tokens.token_hash` are
  unique.
- `workspace_memberships` has a unique `(workspace_id, user_id)` pair.
- `messages` has a unique `(conversation_id, sequence)` pair.

## Foreign keys and deletion behavior

- A workspace owner references a user with `RESTRICT`.
- Workspace membership rows reference workspaces/users with `CASCADE`.
- Documents and conversations reference a workspace with `CASCADE`.
- Document uploader, conversation creator, message author, and audit
  workspace/actor references use `SET NULL` where declared.
- Messages cascade when their conversation is deleted.
- Refresh tokens cascade with their user; `replaced_by_id` uses `SET NULL`.

## Check constraints

- User email length is at least 3; display name is at least 1.
- Workspace name is at least 1; slug is at least 2.
- Membership role is one of owner/admin/member/viewer.
- Document status is pending/processing/ready/failed/deleted and size is
  non-negative.
- Conversation status is active/archived/deleted.
- Message role is system/user/assistant and sequence is non-negative.

## Indexes

| Index | Columns | Query use |
| --- | --- | --- |
| `ix_workspaces_owner_id` | `workspaces(owner_id)` | Owner lookup |
| `ix_workspace_memberships_user_role` | `workspace_memberships(user_id, role)` | User/role membership lookup |
| `ix_documents_workspace_status` | `documents(workspace_id, status)` | Workspace status filter |
| `ix_documents_workspace_created` | `documents(workspace_id, created_at)` | Workspace document chronology |
| `ix_conversations_workspace_created` | `conversations(workspace_id, created_at)` | Workspace conversation chronology |
| `ix_conversations_user_workspace` | `conversations(created_by_id, workspace_id)` | Creator/workspace query |
| `ix_messages_conversation_created` | `messages(conversation_id, created_at)` | Message chronology |
| `ix_audit_logs_workspace_created` | `audit_logs(workspace_id, created_at)` | Workspace audit chronology |
| `ix_audit_logs_actor_created` | `audit_logs(actor_id, created_at)` | Actor audit chronology |
| `ix_audit_logs_action_created` | `audit_logs(action, created_at)` | Action audit chronology |
| `ix_refresh_tokens_user_expires` | `refresh_tokens(user_id, expires_at)` | User token expiry lookup |

Source: SQLAlchemy models and Alembic migrations in `backend/`.
