# Authorization

## Workspace membership

Authentication answers “who is making this request?” Authorization answers
“may this user perform this action on this resource?”

`WorkspaceMembership` associates a user with a workspace and a constrained
role: `viewer`, `member`, `admin`, or `owner`. `get_current_user()` resolves a
valid active user. `require_workspace_role(minimum_role)` compares role ranks.
Feature services also check membership where they operate on a workspace.

Observed role-specific behavior includes admin/owner restrictions for
workspace changes/member management; only an owner can add another owner.
Conversation deletion requires the documented owner/admin rule. Reads and
messages require membership. Verify the specific endpoint/service before
assuming a role.

## Data scoping

Repository methods for documents and conversations take `workspace_id`, and
queries use workspace predicates. `RAGPipeline` checks membership and
conversation/workspace association. Qdrant search always includes
`workspace_id`; optional document IDs narrow results within that workspace.

An ID supplied by a browser is not proof of permission. Every endpoint must
re-check membership even if the UI hides inaccessible records.

## Frontend limitations

The selected workspace, hidden buttons, or route group are UX choices, not
authorization. FastAPI is the authority. The BFF allowlist restricts which API
operations are reachable through the browser but does not replace user/role
checks.

See `backend/src/documind/api/dependencies/auth.py`,
`backend/src/documind/modules/workspaces/service.py`, and
`backend/src/documind/ai/rag/pipeline.py`.
