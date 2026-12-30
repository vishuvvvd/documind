# Conversation management

## Verified backend contract

Conversation operations use the actual FastAPI endpoints:

- `POST /api/v1/conversations`
- `GET /api/v1/conversations`
- `GET /api/v1/conversations/{conversation_id}`
- `GET /api/v1/conversations/{conversation_id}/messages`
- `DELETE /api/v1/conversations/{conversation_id}`

Conversation list and detail operations require `workspace_id`. Create requests
contain only `workspace_id` and `title`.

## Response shapes

Conversation lists and pages use:

```text
{ items, total, offset, limit }
```

The backend message-history implementation returns:

```text
{
  items: [
    { id, role, content, sequence, citations, metadata }
  ],
  total,
  offset,
  limit
}
```

The OpenAPI document does not declare a named message schema or a detailed
message 200 schema. The feature type is therefore documented from the verified
backend implementation and must be compared with OpenAPI during contract updates.

## Workspace isolation

Every conversation operation includes the selected workspace ID. Conversation
queries and mutations use workspace-scoped TanStack Query keys.

## Delete authorization

The backend allows conversation deletion only for workspace owners and admins.
The conversation list and active chat present the delete dialog, but backend 403
responses remain authoritative.
The frontend does not infer a user's role because no membership-role endpoint is
part of the verified conversation contract.

## Cache management

TanStack Query owns conversation and message state:

- Conversation lists use infinite queries with `offset` pagination.
- Conversation details use workspace/conversation detail keys.
- Message history uses workspace/conversation message keys.
- Create invalidates the selected workspace list.
- Delete removes detail/message cache entries and invalidates the list.
