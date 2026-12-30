# Tables and columns

The following field names and nullability are from current SQLAlchemy models
and migrations. `PK`, `FK`, and `UK` mean primary key, foreign key, and unique
key. SQL types are summarized for readability.

## `users`

| Column | Type | Null? | Meaning |
| --- | --- | --- | --- |
| `id` | UUID | No, PK | User identifier |
| `email` | string(320) | No, UK | Normalized account email |
| `display_name` | string(200) | No | Name displayed in the app |
| `password_hash` | string(255) | Yes | Argon2 password hash; not plaintext |
| `is_active` | boolean | No | Whether authentication is allowed |
| `created_at`, `updated_at` | timestamptz | No | Creation/update timestamps |

## `workspaces`

| Column | Type | Null? | Meaning |
| --- | --- | --- | --- |
| `id` | UUID | No, PK | Workspace identifier |
| `owner_id` | UUID | No, FK users | Workspace owner |
| `name` | string(200) | No | Display name |
| `slug` | string(100) | No, UK | Unique URL-friendly name |
| `created_at`, `updated_at` | timestamptz | No | Timestamps |

## `workspace_memberships`

| Column | Type | Null? | Meaning |
| --- | --- | --- | --- |
| `id` | UUID | No, PK | Membership identifier |
| `workspace_id` | UUID | No, FK workspaces | Workspace |
| `user_id` | UUID | No, FK users | Member |
| `role` | string | No | `owner`, `admin`, `member`, or `viewer` |
| `created_at`, `updated_at` | timestamptz | No | Timestamps |

## `documents`

| Column | Type | Null? | Meaning |
| --- | --- | --- | --- |
| `id` | UUID | No, PK | Document identifier |
| `workspace_id` | UUID | No, FK workspaces | Owning workspace |
| `uploaded_by_id` | UUID | Yes, FK users | Uploader; set null on user removal |
| `title`, `original_filename` | string(500) | No | Display title and source name |
| `mime_type` | string(255) | No | Validated media type |
| `size_bytes` | bigint | No | File byte size |
| `storage_provider` | string(50) | No | Storage adapter identifier |
| `storage_reference` | string(2048) | No | Private reference to stored bytes |
| `checksum_sha256` | string(64) | Yes | Optional content checksum |
| `status` | string(20) | No | Processing state |
| `processing_metadata` | JSONB | No | Pipeline stage/count/provider metadata |
| `error_message` | string(2000) | Yes | Safe processing failure text |
| `created_at`, `updated_at` | timestamptz | No | Timestamps |

## `conversations`

| Column | Type | Null? | Meaning |
| --- | --- | --- | --- |
| `id` | UUID | No, PK | Conversation identifier |
| `workspace_id` | UUID | No, FK workspaces | Owning workspace |
| `created_by_id` | UUID | Yes, FK users | Creator |
| `title` | string(500) | No | Conversation title |
| `status` | string(20) | No | `active`, `archived`, or `deleted` |
| `created_at`, `updated_at` | timestamptz | No | Timestamps |

## `messages`

| Column | Type | Null? | Meaning |
| --- | --- | --- | --- |
| `id` | UUID | No, PK | Message identifier |
| `conversation_id` | UUID | No, FK conversations | Parent conversation |
| `author_id` | UUID | Yes, FK users | User author; assistant messages may be null |
| `role` | string | No | `system`, `user`, or `assistant` |
| `content` | text | No | Message content |
| `sequence` | integer | No | Unique order within conversation |
| `citations` | JSONB | No | Citation records |
| `metadata` | JSONB | No | Provider, model, usage, and status metadata |
| `created_at` | timestamptz | No | Creation time |

## `audit_logs`

| Column | Type | Null? | Meaning |
| --- | --- | --- | --- |
| `id` | UUID | No, PK | Event identifier |
| `workspace_id` | UUID | Yes, FK workspaces | Optional workspace scope |
| `actor_id` | UUID | Yes, FK users | Optional actor |
| `action` | string(100) | No | Action name |
| `resource_type` | string(100) | No | Target category |
| `resource_id` | UUID | Yes | Target identifier (not an FK) |
| `ip_address` | string(45) | Yes | Optional network address |
| `metadata` | JSONB | No | Event metadata |
| `created_at` | timestamptz | No | Event time |

## `refresh_tokens`

| Column | Type | Null? | Meaning |
| --- | --- | --- | --- |
| `id` | UUID | No, PK | Session/token-row identifier |
| `user_id` | UUID | No, FK users | User |
| `token_hash` | string(64) | No, UK | SHA-256 digest, not the raw token |
| `family_id` | UUID | No | Rotation/reuse-detection family; not an FK |
| `expires_at` | timestamptz | No | Expiry |
| `revoked_at` | timestamptz | Yes | Revocation time |
| `replaced_by_id` | UUID | Yes, self-FK | Replacement refresh row |
| `created_at` | timestamptz | No | Creation time |

