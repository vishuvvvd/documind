"""Storage integrations."""

from typing import Protocol
from uuid import UUID


class Storage(Protocol):
    async def save(
        self,
        *,
        workspace_id: UUID,
        document_id: UUID,
        extension: str,
        content: bytes,
    ) -> str: ...

    async def delete(self, storage_reference: str) -> None: ...
