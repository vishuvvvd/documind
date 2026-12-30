# Workspace management

## Backend contract

Workspace operations are centralized in `src/lib/api/endpoints.ts` and use the
generated FastAPI types from `src/types/api/openapi.ts`.

Implemented operations:

- `GET /api/v1/workspaces`
- `POST /api/v1/workspaces`
- `GET /api/v1/workspaces/{workspace_id}`
- `PATCH /api/v1/workspaces/{workspace_id}`
- `POST /api/v1/workspaces/{workspace_id}/members`

Workspace list and get operations require the selected workspace context where
applicable. Every workspace mutation passes `workspace_id` explicitly.

## Roles

The backend supports exactly `owner`, `admin`, `member`, and `viewer`.
Updates and member additions require `owner` or `admin`. Only a workspace owner
may add another owner.

The workspace response does not include the current membership role and no
workspace-member-list or membership-role endpoint exists. The frontend therefore:

- confirms owner controls by comparing `auth/me.user_id` with `owner_id`;
- presents update/member controls conservatively to the owner;
- treats backend 403 responses as authoritative for admins and other roles.

This is intentionally not a replacement for backend authorization.

## Pagination

`GET /api/v1/workspaces` uses `offset` and `limit`. The UI uses a 20-item page
size and exposes previous/next controls while results are available.

## Server state

TanStack Query owns workspace list/detail state and mutation cache invalidation:

- Workspace lists use offset/limit query keys.
- Workspace details use `["workspaces", "detail", workspaceId]`.
- Create invalidates workspace list/detail collections.
- Update updates the detail cache and invalidates workspace collections.
- Member addition invalidates the selected workspace detail state.
