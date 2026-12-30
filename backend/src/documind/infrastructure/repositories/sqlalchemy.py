"""Focused SQLAlchemy repository adapters."""

from collections.abc import Sequence
from uuid import UUID, uuid4

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from documind.domain.entities import Conversation, Document, Page, User, Workspace
from documind.infrastructure.database.models import (
    Conversation as ConversationModel,
)
from documind.infrastructure.database.models import Document as DocumentModel
from documind.infrastructure.database.models import User as UserModel
from documind.infrastructure.database.models import Workspace as WorkspaceModel
from documind.infrastructure.database.models import WorkspaceMembership


def _page_limit(limit: int) -> int:
    if limit < 1:
        raise ValueError("Page limit must be at least 1")
    return min(limit, 100)


def _offset(offset: int) -> int:
    if offset < 0:
        raise ValueError("Page offset cannot be negative")
    return offset


def _to_user(model: UserModel) -> User:
    return User(
        id=model.id,
        email=model.email,
        display_name=model.display_name,
        is_active=model.is_active,
        password_hash=model.password_hash,
        created_at=model.created_at,
        updated_at=model.updated_at,
    )


def _to_workspace(model: WorkspaceModel) -> Workspace:
    return Workspace(
        id=model.id,
        owner_id=model.owner_id,
        name=model.name,
        slug=model.slug,
        created_at=model.created_at,
        updated_at=model.updated_at,
    )


def _to_document(model: DocumentModel) -> Document:
    return Document(
        id=model.id,
        workspace_id=model.workspace_id,
        uploaded_by_id=model.uploaded_by_id,
        title=model.title,
        original_filename=model.original_filename,
        mime_type=model.mime_type,
        size_bytes=model.size_bytes,
        storage_provider=model.storage_provider,
        storage_reference=model.storage_reference,
        status=model.status,
        checksum_sha256=model.checksum_sha256,
        processing_metadata=model.processing_metadata,
        error_message=model.error_message,
        created_at=model.created_at,
        updated_at=model.updated_at,
    )


def _to_conversation(model: ConversationModel) -> Conversation:
    return Conversation(
        id=model.id,
        workspace_id=model.workspace_id,
        created_by_id=model.created_by_id,
        title=model.title,
        status=model.status,
        created_at=model.created_at,
        updated_at=model.updated_at,
    )


class SQLAlchemyUserRepository:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def create(
        self,
        *,
        email: str,
        display_name: str,
        password_hash: str | None = None,
    ) -> User:
        entity = User(
            id=uuid4(),
            email=email,
            display_name=display_name,
            is_active=True,
            password_hash=password_hash,
        )
        model = UserModel(
            email=entity.email,
            display_name=entity.display_name,
            password_hash=password_hash,
            is_active=True,
        )
        self._session.add(model)
        await self._session.flush()
        return _to_user(model)

    async def get_by_id(self, user_id: UUID) -> User | None:
        model = await self._session.get(UserModel, user_id)
        return _to_user(model) if model is not None else None

    async def get_by_email(self, email: str) -> User | None:
        normalized = email.strip().lower()
        model = (
            await self._session.execute(select(UserModel).where(UserModel.email == normalized))
        ).scalar_one_or_none()
        return _to_user(model) if model is not None else None

    async def list(self, *, offset: int = 0, limit: int = 50) -> Page[User]:
        offset = _offset(offset)
        limit = _page_limit(limit)
        total = int(
            (
                await self._session.execute(select(func.count()).select_from(UserModel))
            ).scalar_one()
        )
        models = (
            await self._session.execute(
                select(UserModel).order_by(UserModel.created_at.desc()).offset(offset).limit(limit)
            )
        ).scalars().all()
        return Page(tuple(_to_user(model) for model in models), total, offset, limit)

    async def update_active(self, user_id: UUID, *, is_active: bool) -> User | None:
        model = await self._session.get(UserModel, user_id)
        if model is None:
            return None
        model.is_active = is_active
        await self._session.flush()
        return _to_user(model)

    async def update_profile(
        self,
        user_id: UUID,
        *,
        display_name: str,
    ) -> User | None:
        model = await self._session.get(UserModel, user_id)
        if model is None:
            return None
        model.display_name = display_name
        await self._session.flush()
        return _to_user(model)


class SQLAlchemyWorkspaceRepository:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def create(self, *, owner_id: UUID, name: str, slug: str) -> Workspace:
        entity = Workspace(id=uuid4(), owner_id=owner_id, name=name, slug=slug)
        model = WorkspaceModel(owner_id=owner_id, name=entity.name, slug=entity.slug)
        self._session.add(model)
        await self._session.flush()
        return _to_workspace(model)

    async def get_by_id(self, workspace_id: UUID) -> Workspace | None:
        model = await self._session.get(WorkspaceModel, workspace_id)
        return _to_workspace(model) if model is not None else None

    async def get_by_slug(self, slug: str) -> Workspace | None:
        model = (
            await self._session.execute(
                select(WorkspaceModel).where(WorkspaceModel.slug == slug.strip().lower())
            )
        ).scalar_one_or_none()
        return _to_workspace(model) if model is not None else None

    async def list_for_user(
        self,
        user_id: UUID,
        *,
        offset: int = 0,
        limit: int = 50,
    ) -> Page[Workspace]:
        offset = _offset(offset)
        limit = _page_limit(limit)
        statement = (
            select(WorkspaceModel)
            .join(
                WorkspaceMembership,
                WorkspaceMembership.workspace_id == WorkspaceModel.id,
            )
            .where(WorkspaceMembership.user_id == user_id)
        )
        total = int(
            (
                await self._session.execute(
                    select(func.count()).select_from(statement.subquery())
                )
            ).scalar_one()
        )
        models = (
            await self._session.execute(
                statement.order_by(WorkspaceModel.created_at.desc()).offset(offset).limit(limit)
            )
        ).scalars().all()
        return Page(tuple(_to_workspace(model) for model in models), total, offset, limit)

    async def is_member(self, workspace_id: UUID, user_id: UUID) -> bool:
        membership = (
            await self._session.execute(
                select(WorkspaceMembership.id).where(
                    WorkspaceMembership.workspace_id == workspace_id,
                    WorkspaceMembership.user_id == user_id,
                )
            )
        ).scalar_one_or_none()
        return membership is not None

    async def delete(self, workspace_id: UUID) -> bool:
        model = await self._session.get(WorkspaceModel, workspace_id)
        if model is None:
            return False
        await self._session.delete(model)
        await self._session.flush()
        return True

    async def update(
        self,
        workspace_id: UUID,
        *,
        name: str | None = None,
        slug: str | None = None,
    ) -> Workspace | None:
        model = await self._session.get(WorkspaceModel, workspace_id)
        if model is None:
            return None
        if name is not None:
            Workspace(id=model.id, owner_id=model.owner_id, name=name, slug=model.slug)
            model.name = name.strip()
        if slug is not None:
            normalized_slug = slug.strip().lower()
            Workspace(
                id=model.id,
                owner_id=model.owner_id,
                name=model.name,
                slug=normalized_slug,
            )
            model.slug = normalized_slug
        await self._session.flush()
        return _to_workspace(model)

    async def add_member(
        self,
        workspace_id: UUID,
        user_id: UUID,
        *,
        role: str,
    ) -> bool:
        if role not in {"owner", "admin", "member", "viewer"}:
            raise ValueError("Invalid workspace role")
        existing = (
            await self._session.execute(
                select(WorkspaceMembership.id).where(
                    WorkspaceMembership.workspace_id == workspace_id,
                    WorkspaceMembership.user_id == user_id,
                )
            )
        ).scalar_one_or_none()
        if existing is not None:
            return False
        self._session.add(
            WorkspaceMembership(
                workspace_id=workspace_id,
                user_id=user_id,
                role=role,
            )
        )
        await self._session.flush()
        return True

    async def get_member_role(
        self,
        workspace_id: UUID,
        user_id: UUID,
    ) -> str | None:
        return (
            await self._session.execute(
                select(WorkspaceMembership.role).where(
                    WorkspaceMembership.workspace_id == workspace_id,
                    WorkspaceMembership.user_id == user_id,
                )
            )
        ).scalar_one_or_none()


class SQLAlchemyDocumentRepository:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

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
    ) -> Document:
        entity = Document(
            id=id or uuid4(),
            workspace_id=workspace_id,
            uploaded_by_id=uploaded_by_id,
            title=title,
            original_filename=original_filename,
            mime_type=mime_type,
            size_bytes=size_bytes,
            storage_provider=storage_provider,
            storage_reference=storage_reference,
            status="pending",
            checksum_sha256=checksum_sha256,
        )
        model = DocumentModel(
            id=entity.id,
            workspace_id=workspace_id,
            uploaded_by_id=uploaded_by_id,
            title=entity.title,
            original_filename=entity.original_filename,
            mime_type=entity.mime_type,
            size_bytes=entity.size_bytes,
            storage_provider=entity.storage_provider,
            storage_reference=entity.storage_reference,
            checksum_sha256=entity.checksum_sha256,
            status="pending",
            processing_metadata={},
        )
        self._session.add(model)
        await self._session.flush()
        return _to_document(model)

    async def get(self, workspace_id: UUID, document_id: UUID) -> Document | None:
        model = (
            await self._session.execute(
                select(DocumentModel).where(
                    DocumentModel.id == document_id,
                    DocumentModel.workspace_id == workspace_id,
                )
            )
        ).scalar_one_or_none()
        return _to_document(model) if model is not None else None

    async def list(
        self,
        workspace_id: UUID,
        *,
        status: Sequence[str] = (),
        search: str | None = None,
        offset: int = 0,
        limit: int = 50,
    ) -> Page[Document]:
        offset = _offset(offset)
        limit = _page_limit(limit)
        statement = select(DocumentModel).where(DocumentModel.workspace_id == workspace_id)
        if status:
            statement = statement.where(DocumentModel.status.in_(tuple(status)))
        if search:
            statement = statement.where(DocumentModel.title.ilike(f"%{search.strip()}%"))

        total = int(
            (
                await self._session.execute(
                    select(func.count()).select_from(statement.subquery())
                )
            ).scalar_one()
        )
        models = (
            await self._session.execute(
                statement.order_by(DocumentModel.created_at.desc()).offset(offset).limit(limit)
            )
        ).scalars().all()
        return Page(tuple(_to_document(model) for model in models), total, offset, limit)

    async def update_status(
        self,
        workspace_id: UUID,
        document_id: UUID,
        *,
        status: str,
        processing_metadata: dict[str, object] | None = None,
        error_message: str | None = None,
    ) -> Document | None:
        entity_status = Document(
            id=document_id,
            workspace_id=workspace_id,
            uploaded_by_id=None,
            title="placeholder",
            original_filename="placeholder",
            mime_type="application/octet-stream",
            size_bytes=0,
            storage_provider="local",
            storage_reference="placeholder",
            status=status,
        )
        model = (
            await self._session.execute(
                select(DocumentModel).where(
                    DocumentModel.id == document_id,
                    DocumentModel.workspace_id == workspace_id,
                )
            )
        ).scalar_one_or_none()
        if model is None:
            return None
        model.status = entity_status.status
        if processing_metadata is not None:
            model.processing_metadata = processing_metadata
        model.error_message = error_message
        await self._session.flush()
        return _to_document(model)

    async def delete(self, workspace_id: UUID, document_id: UUID) -> bool:
        model = (
            await self._session.execute(
                select(DocumentModel).where(
                    DocumentModel.id == document_id,
                    DocumentModel.workspace_id == workspace_id,
                )
            )
        ).scalar_one_or_none()
        if model is None:
            return False
        await self._session.delete(model)
        await self._session.flush()
        return True


class SQLAlchemyConversationRepository:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def create(
        self,
        *,
        workspace_id: UUID,
        created_by_id: UUID | None,
        title: str,
    ) -> Conversation:
        entity = Conversation(
            id=uuid4(),
            workspace_id=workspace_id,
            created_by_id=created_by_id,
            title=title,
            status="active",
        )
        model = ConversationModel(
            workspace_id=workspace_id,
            created_by_id=created_by_id,
            title=entity.title,
            status="active",
        )
        self._session.add(model)
        await self._session.flush()
        return _to_conversation(model)

    async def get(
        self,
        workspace_id: UUID,
        conversation_id: UUID,
    ) -> Conversation | None:
        model = (
            await self._session.execute(
                select(ConversationModel).where(
                    ConversationModel.id == conversation_id,
                    ConversationModel.workspace_id == workspace_id,
                )
            )
        ).scalar_one_or_none()
        return _to_conversation(model) if model is not None else None

    async def list(
        self,
        workspace_id: UUID,
        *,
        status: Sequence[str] = (),
        search: str | None = None,
        offset: int = 0,
        limit: int = 50,
    ) -> Page[Conversation]:
        offset = _offset(offset)
        limit = _page_limit(limit)
        statement = select(ConversationModel).where(
            ConversationModel.workspace_id == workspace_id
        )
        if status:
            statement = statement.where(ConversationModel.status.in_(tuple(status)))
        if search:
            statement = statement.where(ConversationModel.title.ilike(f"%{search.strip()}%"))

        total = int(
            (
                await self._session.execute(
                    select(func.count()).select_from(statement.subquery())
                )
            ).scalar_one()
        )
        models = (
            await self._session.execute(
                statement.order_by(ConversationModel.created_at.desc()).offset(offset).limit(limit)
            )
        ).scalars().all()
        return Page(tuple(_to_conversation(model) for model in models), total, offset, limit)

    async def update_status(
        self,
        workspace_id: UUID,
        conversation_id: UUID,
        *,
        status: str,
    ) -> Conversation | None:
        entity = Conversation(
            id=conversation_id,
            workspace_id=workspace_id,
            created_by_id=None,
            title="placeholder",
            status=status,
        )
        model = (
            await self._session.execute(
                select(ConversationModel).where(
                    ConversationModel.id == conversation_id,
                    ConversationModel.workspace_id == workspace_id,
                )
            )
        ).scalar_one_or_none()
        if model is None:
            return None
        model.status = entity.status
        await self._session.flush()
        return _to_conversation(model)

    async def delete(self, workspace_id: UUID, conversation_id: UUID) -> bool:
        model = (
            await self._session.execute(
                select(ConversationModel).where(
                    ConversationModel.id == conversation_id,
                    ConversationModel.workspace_id == workspace_id,
                )
            )
        ).scalar_one_or_none()
        if model is None:
            return False
        await self._session.delete(model)
        await self._session.flush()
        return True
