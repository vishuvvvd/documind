"""Repository contracts implemented by infrastructure adapters."""

from collections.abc import Sequence
from typing import Protocol
from uuid import UUID

from documind.domain.entities import Conversation, Document, Page, User, Workspace


class UserRepository(Protocol):
    async def create(
        self,
        *,
        email: str,
        display_name: str,
        password_hash: str | None = None,
    ) -> User: ...

    async def get_by_id(self, user_id: UUID) -> User | None: ...
    async def get_by_email(self, email: str) -> User | None: ...
    async def list(self, *, offset: int = 0, limit: int = 50) -> Page[User]: ...
    async def update_active(self, user_id: UUID, *, is_active: bool) -> User | None: ...
    async def update_profile(
        self,
        user_id: UUID,
        *,
        display_name: str,
    ) -> User | None: ...


class WorkspaceRepository(Protocol):
    async def create(
        self,
        *,
        owner_id: UUID,
        name: str,
        slug: str,
    ) -> Workspace: ...

    async def get_by_id(self, workspace_id: UUID) -> Workspace | None: ...
    async def get_by_slug(self, slug: str) -> Workspace | None: ...
    async def list_for_user(
        self,
        user_id: UUID,
        *,
        offset: int = 0,
        limit: int = 50,
    ) -> Page[Workspace]: ...
    async def is_member(self, workspace_id: UUID, user_id: UUID) -> bool: ...
    async def delete(self, workspace_id: UUID) -> bool: ...
    async def update(
        self,
        workspace_id: UUID,
        *,
        name: str | None = None,
        slug: str | None = None,
    ) -> Workspace | None: ...
    async def add_member(
        self,
        workspace_id: UUID,
        user_id: UUID,
        *,
        role: str,
    ) -> bool: ...
    async def get_member_role(
        self,
        workspace_id: UUID,
        user_id: UUID,
    ) -> str | None: ...


class DocumentRepository(Protocol):
    async def create(
        self,
        *,
        id: UUID | None = None,
        workspace_id: UUID,
        uploaded_by_id: UUID | None,
        title: str,
        original_filename: str,
        mime_type: str,
        size_bytes: int,
        storage_provider: str,
        storage_reference: str,
        checksum_sha256: str | None = None,
    ) -> Document: ...

    async def get(
        self,
        workspace_id: UUID,
        document_id: UUID,
    ) -> Document | None: ...

    async def list(
        self,
        workspace_id: UUID,
        *,
        status: Sequence[str] = (),
        search: str | None = None,
        offset: int = 0,
        limit: int = 50,
    ) -> Page[Document]: ...

    async def update_status(
        self,
        workspace_id: UUID,
        document_id: UUID,
        *,
        status: str,
        processing_metadata: dict[str, object] | None = None,
        error_message: str | None = None,
    ) -> Document | None: ...

    async def delete(self, workspace_id: UUID, document_id: UUID) -> bool: ...


class ConversationRepository(Protocol):
    async def create(
        self,
        *,
        workspace_id: UUID,
        created_by_id: UUID | None,
        title: str,
    ) -> Conversation: ...

    async def get(
        self,
        workspace_id: UUID,
        conversation_id: UUID,
    ) -> Conversation | None: ...

    async def list(
        self,
        workspace_id: UUID,
        *,
        status: Sequence[str] = (),
        search: str | None = None,
        offset: int = 0,
        limit: int = 50,
    ) -> Page[Conversation]: ...

    async def update_status(
        self,
        workspace_id: UUID,
        conversation_id: UUID,
        *,
        status: str,
    ) -> Conversation | None: ...

    async def delete(self, workspace_id: UUID, conversation_id: UUID) -> bool: ...
