"""Local filesystem storage."""

import asyncio
from pathlib import Path
from uuid import UUID


class LocalStorage:
    """Store private uploaded files outside public frontend directories."""

    def __init__(self, root: str | Path) -> None:
        self._root = Path(root).resolve()

    async def save(
        self,
        *,
        workspace_id: UUID,
        document_id: UUID,
        extension: str,
        content: bytes,
    ) -> str:
        safe_extension = extension.lower().lstrip(".")
        if safe_extension not in {"pdf", "docx", "txt"}:
            raise ValueError("Unsupported storage extension")

        directory = self._root / str(workspace_id)
        await asyncio.to_thread(directory.mkdir, parents=True, exist_ok=True)
        destination = directory / f"{document_id}.{safe_extension}"
        await asyncio.to_thread(destination.write_bytes, content)
        return str(destination)

    async def delete(self, storage_reference: str) -> None:
        path = Path(storage_reference)
        resolved = path.resolve()
        if resolved != self._root and self._root not in resolved.parents:
            raise ValueError("Storage reference escapes the configured storage root")
        if await asyncio.to_thread(resolved.exists):
            await asyncio.to_thread(resolved.unlink)
