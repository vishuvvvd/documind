"""Celery background worker application."""

from celery import Celery

from documind.core.config import get_settings
from documind.core.logging import configure_logging
from documind.observability.tracing import configure_tracing

settings = get_settings()
configure_logging(settings)
configure_tracing(settings)
celery_app = Celery(
    "documind",
    broker=settings.celery_broker_url,
    backend=settings.celery_result_backend,
)
celery_app.conf.update(
    task_acks_late=True,
    task_reject_on_worker_lost=True,
    task_track_started=True,
    task_time_limit=settings.ingestion_job_timeout_seconds,
    task_soft_time_limit=max(1, settings.ingestion_job_timeout_seconds - 30),
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="UTC",
    enable_utc=True,
    imports=("documind.workers.tasks.document_ingestion",),
)
celery_app.autodiscover_tasks(["documind.workers"])
