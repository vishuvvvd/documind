"""Application startup and shutdown hooks."""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI

from documind.infrastructure.database.session import create_database_manager
from documind.observability.tracing import shutdown_tracing


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    """Manage application resources for the lifetime of the process."""

    settings = getattr(app.state, "settings", None)
    database = (
        create_database_manager(
            settings.database_url,
            pool_size=settings.database_pool_size,
            max_overflow=settings.database_max_overflow,
            pool_recycle=settings.database_pool_recycle,
        )
        if settings is not None
        else None
    )
    app.state.database = database
    app.state.started = True
    try:
        yield
    finally:
        if database is not None:
            await database.dispose()
        shutdown_tracing()
        app.state.started = False
