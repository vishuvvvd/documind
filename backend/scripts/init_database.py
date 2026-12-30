"""Safely create the DocuMind PostgreSQL role and database if missing."""

import asyncio
import os
from urllib.parse import unquote, urlparse

import asyncpg
from dotenv import load_dotenv


def quote_identifier(value: str) -> str:
    return '"' + value.replace('"', '""') + '"'


def quote_literal(value: str) -> str:
    return "'" + value.replace("'", "''") + "'"


async def initialize() -> None:
    load_dotenv()
    database_url = os.getenv(
        "DATABASE_URL",
        "postgresql+asyncpg://documind:documind@localhost:5432/documind",
    )
    admin_url = os.getenv("POSTGRES_ADMIN_DATABASE_URL", "postgresql:///postgres")

    parsed = urlparse(database_url.replace("postgresql+asyncpg://", "postgresql://"))
    database_name = parsed.path.lstrip("/") or "documind"
    username = unquote(parsed.username or "documind")
    password = unquote(parsed.password or "")

    connection = await asyncpg.connect(admin_url)
    try:
        role_exists = await connection.fetchval(
            "SELECT 1 FROM pg_roles WHERE rolname = $1",
            username,
        )
        if not role_exists:
            await connection.execute(
                f"CREATE ROLE {quote_identifier(username)} "
                f"LOGIN PASSWORD {quote_literal(password)}"
            )

        database_exists = await connection.fetchval(
            "SELECT 1 FROM pg_database WHERE datname = $1",
            database_name,
        )
        if not database_exists:
            await connection.execute(
                f"CREATE DATABASE {quote_identifier(database_name)} "
                f"OWNER {quote_identifier(username)}"
            )

        await connection.execute(
            f"GRANT ALL PRIVILEGES ON DATABASE {quote_identifier(database_name)} "
            f"TO {quote_identifier(username)}"
        )
    finally:
        await connection.close()

    print(
        f"PostgreSQL role and database are ready "
        f"(database={database_name}, role={username})"
    )


if __name__ == "__main__":
    asyncio.run(initialize())
