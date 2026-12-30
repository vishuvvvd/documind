# Data flow

## Document flow

The client validates a selected file, then uploads it as multipart form data
through the BFF. FastAPI checks membership and the file's size, name, media
type, and signature. The original bytes go to the configured storage adapter;
metadata goes to PostgreSQL. Ingestion extracts, cleans, chunks, embeds, and
upserts chunk vectors in Qdrant. Status and processing metadata are updated.

## Chat flow

The chat client sends workspace/conversation IDs, a question, and optional
document IDs. The backend checks the active conversation and membership,
embeds the question, searches Qdrant with workspace scoping, loads bounded
history, and sends source passages plus instructions to the LLM adapter.
Streamed events and final messages/citations are sent and persisted.

## Data separation

| Data | Store | Notes |
| --- | --- | --- |
| User, workspace, membership, document metadata, conversation, message, refresh-token hash | PostgreSQL | Relational constraints and transaction/session handling |
| Original uploaded file | Local storage adapter in the current backend | Metadata stores a storage reference; production persistence/mounting must be configured |
| Embedded chunk vector and payload | Qdrant | Payload includes workspace/document/chunk/page identifiers and text |
| Queue and ingestion lock | Redis | Used only when background processing is enabled |
| Model input/output | Configured provider API | Calls are made server-to-server |

See [RAG workflow](../diagrams/rag-workflow.md) and
[database overview](../DATABASE/database-overview.md).
