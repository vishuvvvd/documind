# MCP architecture status

**MCP (Model Context Protocol) is not implemented in this repository.** The
backend and frontend source and package manifests were searched for MCP
references; no MCP SDK, client, server, tool registry, resource, prompt, or
configuration was found. The current AI flow calls embedding, Qdrant, and LLM
adapters directly.

```mermaid
flowchart LR
    Chat[DocuMind chat endpoint] --> RAG[RAGPipeline]
    RAG --> Embedding[Embedding provider]
    RAG --> Vector[Qdrant vector store]
    RAG --> LLM[OpenAI or Gemini adapter]
    Missing[No MCP client or server exists]
    Missing -. no invocation path .- RAG
```

This diagram intentionally does not invent a future MCP server or tool call.
If MCP is introduced later, its tools must not bypass the existing workspace
authorization boundary.
