# ADR-005: AI and RAG architecture

- **Status:** Inferred from implementation; no formal decision record found.
- **Date:** Not established.

## Context and problem

Users need answers grounded in their own workspace documents rather than
answers based only on general model knowledge.

## Decision observed

The backend extracts and chunks PDF, DOCX, and TXT files, creates OpenAI
embeddings, stores vectors in Qdrant, retrieves workspace-filtered chunks for a
question, and passes them to an OpenAI or Gemini LLM adapter. The chat API can
return a complete response or stream SSE events.

## Alternatives considered

- Send full documents with every question.
- Use keyword-only search.
- Couple the RAG pipeline to one provider SDK.
- Add a reranker or hybrid search stage.

No historical ADR confirms whether these were evaluated.

## Reasons and trade-offs

Chunk retrieval bounds prompt context and supports source citations. Provider
interfaces and factories separate configuration from the RAG flow. Embedding
model/dimension changes require coordinated re-embedding; retrieval quality
depends on extraction, chunking, and selected model behavior.

## Consequences

- Workspace filters are mandatory for vector retrieval/deletion.
- The prompt treats retrieved passages as untrusted and requests citations.
- OCR, standalone reranking, and MCP tools are not present in the current
  traced flow.

## Relevant source

- `backend/src/documind/ai/ingestion/pipeline.py`
- `backend/src/documind/ai/ingestion/chunkers/fixed.py`
- `backend/src/documind/ai/embeddings/factory.py`
- `backend/src/documind/ai/rag/pipeline.py`
- `backend/src/documind/infrastructure/vector_store/qdrant/`
- `backend/src/documind/api/v1/endpoints/chat.py`
