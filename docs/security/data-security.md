# Data security

## Passwords and refresh credentials

Passwords are hashed with Argon2 using `argon2-cffi`; the application does not
store plaintext passwords. Refresh cookies contain opaque values, while
PostgreSQL stores SHA-256 digests, expiry, revocation, family, and replacement
metadata.

## Uploaded files and extracted content

The backend validates document type and size before storage. PostgreSQL stores
file metadata and a storage reference, not document bytes. The current backend
uses local storage; its deployment persistence and backup must be configured.
Extracted text is sent to the configured embedding provider and relevant
retrieved chunks are sent to the configured LLM provider.

Qdrant payloads contain chunk text and workspace/document/page identifiers.
Search and delete are filtered by workspace. Access to Qdrant must be restricted
to trusted application infrastructure.

## Prompts, model output, and browser rendering

RAG tells the model retrieved content is untrusted, instructs it to ignore
embedded commands, and requests supported citations. This is defense-in-depth,
not a prompt-injection proof. No tools are executed by the current RAG flow.
The frontend renders assistant Markdown with sanitization and skips raw HTML.

## Database and audit data

PostgreSQL stores account data, workspace metadata, conversation text, citations,
and provider usage metadata. An `audit_logs` table exists in the schema; the
presence of the table alone does not prove every security-relevant action is
currently recorded.

## Logging

Backend and frontend redactors cover known sensitive field names and values.
Redaction is defense-in-depth, not permission to log credentials, prompts,
uploaded content, or full API bodies. Prefer request IDs and safe categorical
metadata.

## Recommendations

- Encrypt disks, backups, and network paths using platform capabilities.
- Set explicit retention/deletion policies for PostgreSQL, file storage,
  Qdrant vectors, logs, and model-provider data.
- Restrict provider/network access and review provider data-processing terms.
- Test that deletion removes file, metadata, and workspace-filtered vectors.
