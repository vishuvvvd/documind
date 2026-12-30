"""Integration tests for database infrastructure construction."""

import pytest
from sqlalchemy.orm import Mapped, mapped_column

from documind.infrastructure.database.base import Base
from documind.infrastructure.database.session import create_database_manager


class DatabaseProbe(Base):
    __tablename__ = "database_probe"

    id: Mapped[int] = mapped_column(primary_key=True)


@pytest.mark.asyncio
async def test_database_manager_creation_and_disposal() -> None:
    manager = create_database_manager(
        "postgresql://documind:documind@localhost:5432/documind"
    )

    assert "postgresql+asyncpg://" in str(manager.engine.url)
    await manager.dispose()


def test_declarative_base_metadata() -> None:
    assert "database_probe" in Base.metadata.tables
