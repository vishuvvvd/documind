# Document management

## Backend contract

Document operations use the live FastAPI OpenAPI contract:

- `POST /api/v1/documents`
- `GET /api/v1/documents`
- `GET /api/v1/documents/{document_id}`
- `DELETE /api/v1/documents/{document_id}`
- `GET /api/v1/documents/{document_id}/status`

Every document operation is workspace-scoped. List, get, status and delete
requests include `workspace_id`; upload includes it in multipart form data.

## Upload validation

The backend accepts PDF, DOCX and UTF-8 TXT files and uses a 25 MiB
`document_upload_max_bytes` limit. The frontend validates:

- file extension
- file size
- common MIME type

The backend remains authoritative and additionally validates file signatures,
DOCX structure and UTF-8 content.

## Multipart and cancellation

Uploads use `FormData`. The browser sets the multipart boundary; application
code never sets `Content-Type: multipart/form-data` manually.

Uploads use XMLHttpRequest to expose browser upload progress and an
`AbortSignal` cancellation control. Cancellation remains local to the upload
request and does not delete a server document after the upload succeeds.

## Processing and retry

The backend statuses are `pending`, `processing`, `ready`, `failed`, and
`deleted`. TanStack Query polls status for pending or processing documents.

There is no document retry or reprocessing endpoint. The failed-document UI
offers re-upload, which creates a new document through the supported upload
endpoint; it does not claim to retry the existing record.

## Delete

Delete requires confirmation and sends both `document_id` and `workspace_id`.
The backend returns 204 and removes the stored document and indexed vectors.
