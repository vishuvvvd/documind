"""Grounded RAG chat endpoint."""

import json
from collections.abc import AsyncIterator
from uuid import UUID

from fastapi import APIRouter, Depends, Request
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from documind.ai.embeddings.factory import create_embedding_provider
from documind.ai.llms.factory import create_llm_provider
from documind.ai.rag.pipeline import RAGPipeline
from documind.api.dependencies.auth import get_current_user
from documind.core.config import get_settings
from documind.infrastructure.database.models.user import User
from documind.infrastructure.database.session import get_db_session
from documind.infrastructure.vector_store.qdrant import QdrantVectorStore
from documind.observability.ai_tracing import SafeAITracer

router = APIRouter(prefix="/chat", tags=["chat"])


class ChatRequest(BaseModel):
    workspace_id: UUID
    conversation_id: UUID
    question: str = Field(min_length=1, max_length=10000)
    document_ids: tuple[UUID, ...] = ()


class CitationResponse(BaseModel):
    source_number: int
    document_id: UUID
    chunk_id: str
    page_numbers: list[int]
    score: float


class ChatResponse(BaseModel):
    conversation_id: UUID
    answer: str
    citations: list[CitationResponse]
    provider: str
    model: str
    usage: dict[str, int]


@router.post("/completions", response_model=ChatResponse)
async def create_chat_completion(
    payload: ChatRequest,
    user: User = Depends(get_current_user),  # noqa: B008
    session: AsyncSession = Depends(get_db_session),  # noqa: B008
) -> ChatResponse:
    settings = get_settings()
    embedding = create_embedding_provider(settings)
    llm = create_llm_provider(settings)
    vectors = QdrantVectorStore(
        url=settings.qdrant_url,
        collection_name=settings.qdrant_collection,
        dimensions=settings.embedding_dimensions,
        api_key=(
            settings.qdrant_api_key.get_secret_value()
            if settings.qdrant_api_key.get_secret_value()
            else None
        ),
        timeout_seconds=settings.qdrant_timeout_seconds,
        max_retries=settings.qdrant_max_retries,
    )
    pipeline = RAGPipeline(
        session,
        embedding_provider=embedding,
        vector_store=vectors,
        llm_provider=llm,
        context_chars=settings.rag_context_chars,
        history_chars=settings.rag_history_chars,
        retrieval_limit=settings.rag_retrieval_limit,
        max_output_tokens=settings.llm_max_output_tokens,
        ai_tracer=SafeAITracer(settings),
    )
    try:
        response = await pipeline.answer(
            workspace_id=payload.workspace_id,
            conversation_id=payload.conversation_id,
            actor_id=user.id,
            question=payload.question,
            document_ids=payload.document_ids,
        )
        return ChatResponse(
            conversation_id=response.conversation_id,
            answer=response.answer,
            citations=[
                CitationResponse(
                    source_number=citation.source_number,
                    document_id=citation.document_id,
                    chunk_id=citation.chunk_id,
                    page_numbers=list(citation.page_numbers),
                    score=citation.score,
                )
                for citation in response.citations
            ],
            provider=response.provider,
            model=response.model,
            usage={
                "input_tokens": response.usage.input_tokens,
                "output_tokens": response.usage.output_tokens,
                "total_tokens": response.usage.total_tokens,
            },
        )
    finally:
        close = getattr(embedding, "close", None)
        if close is not None:
            await close()
        close = getattr(llm, "close", None)
        if close is not None:
            await close()
        await vectors.close()


@router.post("/stream")
async def stream_chat_completion(
    payload: ChatRequest,
    request: Request,
    user: User = Depends(get_current_user),  # noqa: B008
    session: AsyncSession = Depends(get_db_session),  # noqa: B008
) -> StreamingResponse:
    settings = get_settings()
    embedding = create_embedding_provider(settings)
    llm = create_llm_provider(settings)
    vectors = QdrantVectorStore(
        url=settings.qdrant_url,
        collection_name=settings.qdrant_collection,
        dimensions=settings.embedding_dimensions,
        api_key=(
            settings.qdrant_api_key.get_secret_value()
            if settings.qdrant_api_key.get_secret_value()
            else None
        ),
        timeout_seconds=settings.qdrant_timeout_seconds,
        max_retries=settings.qdrant_max_retries,
    )
    pipeline = RAGPipeline(
        session,
        embedding_provider=embedding,
        vector_store=vectors,
        llm_provider=llm,
        context_chars=settings.rag_context_chars,
        history_chars=settings.rag_history_chars,
        retrieval_limit=settings.rag_retrieval_limit,
        max_output_tokens=settings.llm_max_output_tokens,
        ai_tracer=SafeAITracer(settings),
    )

    async def event_stream() -> AsyncIterator[str]:
        stream = pipeline.stream_answer(
            workspace_id=payload.workspace_id,
            conversation_id=payload.conversation_id,
            actor_id=user.id,
            question=payload.question,
            document_ids=payload.document_ids,
        )
        try:
            async for event in stream:
                if await request.is_disconnected():
                    close_stream = getattr(stream, "aclose", None)
                    if close_stream is not None:
                        await close_stream()
                    return
                citations = [
                    {
                        "source_number": citation.source_number,
                        "document_id": str(citation.document_id),
                        "chunk_id": citation.chunk_id,
                        "page_numbers": list(citation.page_numbers),
                        "score": citation.score,
                    }
                    for citation in event.citations
                ]
                data: dict[str, object] = {"text": event.text}
                if event.citations:
                    data["citations"] = citations
                if event.usage is not None:
                    data["usage"] = {
                        "input_tokens": event.usage.input_tokens,
                        "output_tokens": event.usage.output_tokens,
                        "total_tokens": event.usage.total_tokens,
                    }
                if event.provider:
                    data["provider"] = event.provider
                if event.model:
                    data["model"] = event.model
                yield (
                    f"event: {event.kind}\n"
                    f"data: {json.dumps(data, ensure_ascii=False)}\n\n"
                )
        finally:
            close = getattr(embedding, "close", None)
            if close is not None:
                await close()
            close = getattr(llm, "close", None)
            if close is not None:
                await close()
            await vectors.close()

    return StreamingResponse(
        event_stream(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
        },
    )
