"""Document extraction and synchronous ingestion orchestration."""

import asyncio
from pathlib import Path

import structlog

from documind.ai.embeddings.base import EmbeddingProvider
from documind.ai.ingestion.chunkers import (
    ChunkConfig,
    DocumentChunker,
    FixedSizeChunker,
)
from documind.ai.ingestion.cleaners import DefaultTextCleaner, TextCleaner
from documind.ai.ingestion.extractors import (
    DocumentExtractor,
    DOCXExtractor,
    ExtractionMetadata,
    ExtractionResult,
    PDFExtractor,
    TextExtractor,
)
from documind.domain.entities import Document
from documind.domain.repositories import DocumentRepository
from documind.infrastructure.vector_store.base import (
    VectorRecord,
    VectorStore,
)


class ExtractionPipeline:
    """Select and run an extractor without changing database status."""

    def __init__(self, repository: DocumentRepository | None = None) -> None:
        self._repository = repository

    @staticmethod
    def _extractor_for(document: Document) -> DocumentExtractor | None:
        filename = document.original_filename.lower()
        if filename.endswith(".pdf") or document.mime_type == "application/pdf":
            return PDFExtractor()
        if filename.endswith(".docx"):
            return DOCXExtractor()
        if filename.endswith(".txt") or document.mime_type == "text/plain":
            return TextExtractor()
        return None

    async def extract(self, document: Document) -> ExtractionResult:
        if self._repository is not None:
            await self._repository.update_status(
                document.workspace_id,
                document.id,
                status="processing",
                processing_metadata={"stage": "extraction"},
                error_message=None,
            )
        extractor = self._extractor_for(document)
        if extractor is None:
            result = ExtractionResult(
                status="failed",
                pages=(),
                metadata=ExtractionMetadata(document_type="unknown"),
                error="Unsupported document type",
            )
        else:
            result = await asyncio.to_thread(
                extractor.extract,
                Path(document.storage_reference),
                document.original_filename,
            )

        if self._repository is not None:
            await self._repository.update_status(
                document.workspace_id,
                document.id,
                status="failed" if result.status == "failed" else "ready",
                processing_metadata={
                    "stage": "complete",
                    "extraction_status": result.status,
                },
                error_message=result.error,
            )
        return result


class IngestionOrchestrator:
    """Compose extraction, cleaning, chunking, embeddings and Qdrant."""

    def __init__(
        self,
        repository: DocumentRepository,
        *,
        extraction_pipeline: ExtractionPipeline | None = None,
        cleaner: TextCleaner | None = None,
        chunker: DocumentChunker | None = None,
        embedding_provider: EmbeddingProvider,
        vector_store: VectorStore,
        chunk_config: ChunkConfig,
    ) -> None:
        self._repository = repository
        self._extraction = extraction_pipeline or ExtractionPipeline()
        self._cleaner = cleaner or DefaultTextCleaner()
        self._chunker = chunker or FixedSizeChunker()
        self._embedding = embedding_provider
        self._vectors = vector_store
        self._chunk_config = chunk_config
        self._logger = structlog.get_logger(__name__)

    async def process(self, document: Document) -> ExtractionResult:
        cleaned: ExtractionResult | None = None
        await self._repository.update_status(
            document.workspace_id,
            document.id,
            status="processing",
            processing_metadata={
                "stage": "extraction",
                "extraction_status": "processing",
            },
            error_message=None,
        )

        try:
            await self._vectors.delete_document(
                workspace_id=document.workspace_id,
                document_id=document.id,
            )

            extraction = await self._extraction.extract(document)
            cleaned = self._cleaner.clean(extraction)
            if cleaned.status == "failed":
                await self._record_failure(document, cleaned.error or "Extraction failed")
                return cleaned
            if cleaned.status == "empty":
                await self._repository.update_status(
                    document.workspace_id,
                    document.id,
                    status="ready",
                    processing_metadata={
                        "stage": "complete",
                        "extraction_status": "empty",
                        "chunk_count": 0,
                        "embedding_count": 0,
                    },
                    error_message=None,
                )
                self._logger.info(
                    "document_ingestion_empty",
                    document_id=str(document.id),
                    workspace_id=str(document.workspace_id),
                )
                return cleaned

            await self._repository.update_status(
                document.workspace_id,
                document.id,
                status="processing",
                processing_metadata={
                    "stage": "chunking",
                    "extraction_status": cleaned.status,
                },
                error_message=None,
            )
            chunks = self._chunker.chunk(
                document.id,
                cleaned,
                self._chunk_config,
            )
            if not chunks:
                await self._repository.update_status(
                    document.workspace_id,
                    document.id,
                    status="ready",
                    processing_metadata={
                        "stage": "complete",
                        "extraction_status": "empty",
                        "chunk_count": 0,
                        "embedding_count": 0,
                    },
                    error_message=None,
                )
                return cleaned

            await self._repository.update_status(
                document.workspace_id,
                document.id,
                status="processing",
                processing_metadata={
                    "stage": "embedding",
                    "chunk_count": len(chunks),
                    "extraction_status": cleaned.status,
                },
                error_message=None,
            )
            embedding = await self._embedding.embed(
                tuple(chunk.text for chunk in chunks)
            )
            if len(embedding.vectors) != len(chunks):
                error_message = "Embedding provider returned an unexpected vector count"
                await self._record_failure(document, error_message)
                return ExtractionResult(
                    status="failed",
                    pages=cleaned.pages,
                    metadata=cleaned.metadata,
                    warnings=cleaned.warnings,
                    error=error_message,
                )

            await self._vectors.ensure_collection(embedding.metadata.dimensions)
            records = tuple(
                VectorRecord(
                    chunk_id=chunk.chunk_id,
                    document_id=document.id,
                    workspace_id=document.workspace_id,
                    page_numbers=chunk.page_numbers,
                    vector=embedding.vectors[index],
                    text=chunk.text,
                    chunk_order=chunk.order,
                    char_count=chunk.char_count,
                    token_count=chunk.token_count,
                    heading_context=chunk.heading_context,
                    provider=embedding.metadata.provider,
                    model=embedding.metadata.model,
                )
                for index, chunk in enumerate(chunks)
            )

            await self._repository.update_status(
                document.workspace_id,
                document.id,
                status="processing",
                processing_metadata={
                    "stage": "vector_upsert",
                    "chunk_count": len(chunks),
                    "embedding_count": len(records),
                    "embedding_provider": embedding.metadata.provider,
                    "embedding_model": embedding.metadata.model,
                    "embedding_dimensions": embedding.metadata.dimensions,
                },
                error_message=None,
            )
            await self._vectors.upsert(records)

            await self._repository.update_status(
                document.workspace_id,
                document.id,
                status="ready",
                processing_metadata={
                    "stage": "complete",
                    "extraction_status": cleaned.status,
                    "chunk_count": len(chunks),
                    "embedding_count": len(records),
                    "embedding_provider": embedding.metadata.provider,
                    "embedding_model": embedding.metadata.model,
                    "embedding_dimensions": embedding.metadata.dimensions,
                    "warnings": list(cleaned.warnings),
                },
                error_message=None,
            )
            self._logger.info(
                "document_ingestion_complete",
                document_id=str(document.id),
                workspace_id=str(document.workspace_id),
                chunk_count=len(chunks),
                embedding_provider=embedding.metadata.provider,
                embedding_model=embedding.metadata.model,
            )
            return cleaned
        except Exception as exc:
            error_message = f"Ingestion failed: {exc.__class__.__name__}"
            await self._record_failure(document, error_message)
            self._logger.error(
                "document_ingestion_failed",
                document_id=str(document.id),
                workspace_id=str(document.workspace_id),
                error_type=exc.__class__.__name__,
            )
            return ExtractionResult(
                status="failed",
                pages=cleaned.pages if cleaned is not None else (),
                metadata=(
                    cleaned.metadata
                    if cleaned is not None
                    else ExtractionMetadata(document_type="unknown")
                ),
                error=error_message,
            )

    async def _record_failure(
        self,
        document: Document,
        error_message: str,
    ) -> None:
        await self._repository.update_status(
            document.workspace_id,
            document.id,
            status="failed",
            processing_metadata={
                "stage": "failed",
                "extraction_status": "failed",
            },
            error_message=error_message,
        )
