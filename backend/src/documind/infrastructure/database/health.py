"""Database connectivity checks."""

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker


async def check_database_connectivity(
    session_factory: async_sessionmaker[AsyncSession],
) -> bool:
    """Execute a minimal query to verify database connectivity."""

    async with session_factory() as session:
        result = await session.execute(text("SELECT 1"))
        return result.scalar_one() == 1
