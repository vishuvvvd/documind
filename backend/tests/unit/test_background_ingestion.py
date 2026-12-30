"""Tests for Redis/Celery background ingestion configuration."""

from documind.workers.app import celery_app
from documind.workers.tasks.document_ingestion import ingest_document


def test_celery_ingestion_task_is_registered() -> None:
    assert ingest_document.name == "documind.ingest_document"
    assert "documind.ingest_document" in celery_app.tasks


def test_celery_retry_and_acknowledgement_configuration() -> None:
    assert celery_app.conf.task_acks_late is True
    assert celery_app.conf.task_reject_on_worker_lost is True
    assert celery_app.conf.task_track_started is True
