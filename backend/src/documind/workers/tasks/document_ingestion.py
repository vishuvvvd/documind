"""Idempotent background document ingestion task."""

import asyncio
import time
from secrets import token_hex
from uuid import UUID

from celery.exceptions import SoftTimeLimitExceeded
from opentelemetry import metrics
from redis import Redis

from documind.ai.embeddings.factory import create_embedding_provider
from documind.ai.ingestion.chunkers import ChunkConfig
from documind.ai.ingestion.pipeline import IngestionOrchestrator
from documind.core.config import get_settings
from documind.infrastructure.database.session import create_database_manager
from documind.infrastructure.repositories.sqlalchemy import SQLAlchemyDocumentRepository
from documind.infrastructure.vector_store.qdrant import QdrantVectorStore
from documind.workers.app import celery_app

_meter = metrics.get_meter("documind-worker")
_ingestion_jobs = _meter.create_counter(
    "documind.ingestion.jobs",
    description="Document ingestion task outcomes",
    unit="{job}",
)
_ingestion_duration = _meter.create_histogram(
    "documind.ingestion.duration",
    description="Document ingestion task duration",
    unit="s",
)


async def record_dead_letter(
    workspace_id: str,
    document_id: str,
    error: Exception,
) -> None:
    settings = get_settings()
    manager = create_database_manager(settings.database_url)
    redis = Redis.from_url(settings.celery_broker_url)
    try:
        async with manager.session_factory() as session:
            repository = SQLAlchemyDocumentRepository(session)
            await repository.update_status(
                UUID(workspace_id),
                UUID(document_id),
                status="failed",
                processing_metadata={
                    "stage": "failed",
                    "dead_letter": True,
                    "error_type": error.__class__.__name__,
                },
                error_message="Document ingestion failed after retries",
            )
            await session.commit()
        redis.rpush(
            "documind:dead-letter:document-ingestion",
            f"{workspace_id}:{document_id}",
        )
    finally:
        await manager.dispose()


@celery_app.task(
    name="documind.ingest_document",
    bind=True,
    autoretry_for=(SoftTimeLimitExceeded, TimeoutError, ConnectionError),
    retry_backoff=True,
    retry_backoff_max=300,
    retry_jitter=True,
    max_retries=get_settings().ingestion_job_max_retries,
)
def ingest_document(
    self: object,
    workspace_id: str,
    document_id: str,
) -> dict[str, str]:
    settings = get_settings()
    redis = Redis.from_url(settings.celery_broker_url)
    lock_key = f"documind:ingest-lock:{workspace_id}:{document_id}"
    lock_token = token_hex(16)
    lock = redis.set(
        lock_key,
        lock_token,
        nx=True,
        ex=settings.ingestion_job_timeout_seconds,
    )
    if not lock:
        _ingestion_jobs.add(1, {"status": "already_processing"})
        return {"status": "already_processing", "document_id": document_id}

    async def run() -> dict[str, str]:
        manager = create_database_manager(settings.database_url)
        embedding = create_embedding_provider(settings)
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
        try:
            async with manager.session_factory() as session:
                repository = SQLAlchemyDocumentRepository(session)
                document = await repository.get(UUID(workspace_id), UUID(document_id))
                if document is None:
                    return {"status": "not_found", "document_id": document_id}
                if document.status == "ready":
                    await repository.update_status(
                        UUID(workspace_id),
                        UUID(document_id),
                        status="ready",
                        processing_metadata={
                            "stage": "complete",
                            "idempotency": "already_ready",
                        },
                        error_message=None,
                    )
                    await session.commit()
                    return {"status": "already_ready", "document_id": document_id}

                orchestrator = IngestionOrchestrator(
                    repository,
                    embedding_provider=embedding,
                    vector_store=vectors,
                    chunk_config=ChunkConfig(
                        chunk_size=settings.chunk_size_chars,
                        overlap=settings.chunk_overlap_chars,
                    ),
                )
                result = await orchestrator.process(document)
                await session.commit()
                return {
                    "status": "completed" if result.status != "failed" else "failed",
                    "document_id": document_id,
                }
        finally:
            close_embedding = getattr(embedding, "close", None)
            if close_embedding is not None:
                await close_embedding()
            await vectors.close()
            await manager.dispose()

    started_at = time.perf_counter()
    status = "failed"
    try:
        result = asyncio.run(run())
        status = result["status"]
        return result
    except Exception as exc:
        request = getattr(self, "request", None)
        if request is not None and request.retries >= settings.ingestion_job_max_retries:
            asyncio.run(record_dead_letter(workspace_id, document_id, exc))
            raise exc
        raise self.retry(exc=exc) from exc
    finally:
        _ingestion_jobs.add(1, {"status": status})
        _ingestion_duration.record(time.perf_counter() - started_at)
        redis.eval(
            "if redis.call('get', KEYS[1]) == ARGV[1] "
            "then return redis.call('del', KEYS[1]) "
            "else return 0 end",
            1,
            lock_key,
            lock_token,
        )
