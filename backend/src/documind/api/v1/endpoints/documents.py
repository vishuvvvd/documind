"""Document management endpoints."""

from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, File, Form, Query, UploadFile, status
from fastapi.responses import Response
from sqlalchemy.ext.asyncio import AsyncSession

from documind.ai.embeddings.factory import create_embedding_provider
from documind.ai.ingestion.chunkers import ChunkConfig
from documind.ai.ingestion.pipeline import IngestionOrchestrator
from documind.api.dependencies.auth import get_current_user
from documind.core.config import get_settings
from documind.infrastructure.database.models.user import User
from documind.infrastructure.database.session import get_db_session
from documind.infrastructure.repositories.sqlalchemy import (
    SQLAlchemyDocumentRepository,
    SQLAlchemyWorkspaceRepository,
)
from documind.infrastructure.storage.local import LocalStorage
from documind.infrastructure.vector_store.qdrant import QdrantVectorStore
from documind.modules.documents.schemas import (
    DocumentPageResponse,
    DocumentResponse,
    DocumentStatusResponse,
)
from documind.modules.documents.service import DocumentService

router = APIRouter(prefix="/documents", tags=["documents"])


def _service(session: AsyncSession) -> DocumentService:
    settings = get_settings()
    return DocumentService(
        SQLAlchemyDocumentRepository(session),
        SQLAlchemyWorkspaceRepository(session),
        LocalStorage(settings.local_storage_path),
        max_upload_bytes=settings.document_upload_max_bytes,
    )


@router.post("", status_code=status.HTTP_201_CREATED, response_model=DocumentResponse)
async def upload_document(
    workspace_id: Annotated[UUID, Form()],
    file: Annotated[UploadFile, File()],
    user: User = Depends(get_current_user),  # noqa: B008
    session: AsyncSession = Depends(get_db_session),  # noqa: B008
) -> DocumentResponse:
    settings = get_settings()
    content = await file.read(settings.document_upload_max_bytes + 1)
    uploaded = await _service(session).upload(
        workspace_id=workspace_id,
        uploaded_by_id=user.id,
        filename=file.filename or "",
        mime_type=file.content_type or "application/octet-stream",
        content=content,
    )

    if settings.document_processing_mode.lower() == "background":
        from documind.workers.app import celery_app

        celery_app.send_task(
            "documind.ingest_document",
            args=[str(workspace_id), str(uploaded.id)],
        )
        return await _service(session).get(
            workspace_id=workspace_id,
            document_id=uploaded.id,
            actor_id=user.id,
        )

    document_repository = SQLAlchemyDocumentRepository(session)
    document = await document_repository.get(workspace_id, uploaded.id)
    if document is not None:
        try:
            embedding_provider = create_embedding_provider(settings)
            vector_store = QdrantVectorStore(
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
            try:
                await IngestionOrchestrator(
                    document_repository,
                    embedding_provider=embedding_provider,
                    vector_store=vector_store,
                    chunk_config=ChunkConfig(
                        chunk_size=settings.chunk_size_chars,
                        overlap=settings.chunk_overlap_chars,
                    ),
                ).process(document)
            finally:
                close_embedding = getattr(embedding_provider, "close", None)
                if close_embedding is not None:
                    await close_embedding()
                await vector_store.close()
        except Exception as exc:
            await document_repository.update_status(
                workspace_id,
                uploaded.id,
                status="failed",
                processing_metadata={
                    "stage": "failed",
                    "extraction_status": "failed",
                },
                error_message=f"Ingestion setup failed: {exc.__class__.__name__}",
            )

    return await _service(session).get(
        workspace_id=workspace_id,
        document_id=uploaded.id,
        actor_id=user.id,
    )


@router.get("", response_model=DocumentPageResponse)
async def list_documents(
    workspace_id: UUID = Query(...),  # noqa: B008
    status_filter: Annotated[
        tuple[Literal["pending", "processing", "ready", "failed", "deleted"], ...],
        Query(alias="status"),
    ] = (),
    search: str | None = Query(default=None, max_length=500),
    offset: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=100),
    user: User = Depends(get_current_user),  # noqa: B008
    session: AsyncSession = Depends(get_db_session),  # noqa: B008
) -> DocumentPageResponse:
    return await _service(session).list(
        workspace_id=workspace_id,
        actor_id=user.id,
        status=status_filter,
        search=search,
        offset=offset,
        limit=limit,
    )


@router.get("/{document_id}", response_model=DocumentResponse)
async def get_document(
    document_id: UUID,
    workspace_id: UUID = Query(...),  # noqa: B008
    user: User = Depends(get_current_user),  # noqa: B008
    session: AsyncSession = Depends(get_db_session),  # noqa: B008
) -> DocumentResponse:
    return await _service(session).get(
        workspace_id=workspace_id,
        document_id=document_id,
        actor_id=user.id,
    )


@router.delete("/{document_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_document(
    document_id: UUID,
    workspace_id: UUID = Query(...),  # noqa: B008
    user: User = Depends(get_current_user),  # noqa: B008
    session: AsyncSession = Depends(get_db_session),  # noqa: B008
) -> Response:
    settings = get_settings()
    await _service(session).delete(
        workspace_id=workspace_id,
        document_id=document_id,
        actor_id=user.id,
    )
    vector_store = QdrantVectorStore(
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
    try:
        await vector_store.delete_document(
            workspace_id=workspace_id,
            document_id=document_id,
        )
    finally:
        await vector_store.close()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/{document_id}/status", response_model=DocumentStatusResponse)
async def get_document_status(
    document_id: UUID,
    workspace_id: UUID = Query(...),  # noqa: B008
    user: User = Depends(get_current_user),  # noqa: B008
    session: AsyncSession = Depends(get_db_session),  # noqa: B008
) -> DocumentStatusResponse:
    return await _service(session).status(
        workspace_id=workspace_id,
        document_id=document_id,
        actor_id=user.id,
    )
