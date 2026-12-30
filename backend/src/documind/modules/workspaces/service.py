"""Workspace management business operations."""

from uuid import UUID

from documind.core.exceptions import ConflictError, ForbiddenError, NotFoundError
from documind.domain.entities import Workspace
from documind.domain.repositories import UserRepository, WorkspaceRepository
from documind.modules.workspaces.schemas import (
    AddWorkspaceMemberRequest,
    CreateWorkspaceRequest,
    UpdateWorkspaceRequest,
    WorkspaceMemberResponse,
    WorkspacePageResponse,
    WorkspaceResponse,
)


class WorkspaceService:
    def __init__(
        self,
        repository: WorkspaceRepository,
        user_repository: UserRepository,
    ) -> None:
        self._repository = repository
        self._users = user_repository

    @staticmethod
    def _response(workspace: Workspace) -> WorkspaceResponse:
        return WorkspaceResponse(
            id=workspace.id,
            owner_id=workspace.owner_id,
            name=workspace.name,
            slug=workspace.slug,
            created_at=workspace.created_at,
            updated_at=workspace.updated_at,
        )

    async def create(
        self,
        owner_id: UUID,
        payload: CreateWorkspaceRequest,
    ) -> WorkspaceResponse:
        existing = await self._repository.get_by_slug(payload.slug)
        if existing is not None:
            raise ConflictError("A workspace with this slug already exists")
        workspace = await self._repository.create(
            owner_id=owner_id,
            name=payload.name,
            slug=payload.slug,
        )
        added = await self._repository.add_member(
            workspace.id,
            owner_id,
            role="owner",
        )
        if not added:
            raise ConflictError("Workspace owner membership could not be created")
        return self._response(workspace)

    async def list(
        self,
        user_id: UUID,
        *,
        offset: int,
        limit: int,
    ) -> WorkspacePageResponse:
        page = await self._repository.list_for_user(
            user_id,
            offset=offset,
            limit=limit,
        )
        return WorkspacePageResponse(
            items=[self._response(item) for item in page.items],
            total=page.total,
            offset=page.offset,
            limit=page.limit,
        )

    async def get(self, workspace_id: UUID, user_id: UUID) -> WorkspaceResponse:
        if not await self._repository.is_member(workspace_id, user_id):
            raise ForbiddenError("Workspace access denied")
        workspace = await self._repository.get_by_id(workspace_id)
        if workspace is None:
            raise NotFoundError("Workspace not found")
        return self._response(workspace)

    async def update(
        self,
        workspace_id: UUID,
        actor_id: UUID,
        payload: UpdateWorkspaceRequest,
    ) -> WorkspaceResponse:
        await self._require_role(workspace_id, actor_id, {"owner", "admin"})
        if payload.slug is not None:
            existing = await self._repository.get_by_slug(payload.slug)
            if existing is not None and existing.id != workspace_id:
                raise ConflictError("A workspace with this slug already exists")
        workspace = await self._repository.update(
            workspace_id,
            name=payload.name,
            slug=payload.slug,
        )
        if workspace is None:
            raise NotFoundError("Workspace not found")
        return self._response(workspace)

    async def add_member(
        self,
        workspace_id: UUID,
        actor_id: UUID,
        payload: AddWorkspaceMemberRequest,
    ) -> WorkspaceMemberResponse:
        await self._require_role(workspace_id, actor_id, {"owner", "admin"})
        if payload.role == "owner":
            actor_role = await self._repository.get_member_role(
                workspace_id,
                actor_id,
            )
            if actor_role != "owner":
                raise ForbiddenError("Only workspace owners can add owners")
        user = await self._users.get_by_email(str(payload.email))
        if user is None:
            raise NotFoundError("User not found")
        added = await self._repository.add_member(
            workspace_id,
            user.id,
            role=payload.role,
        )
        if not added:
            raise ConflictError("User is already a workspace member")
        return WorkspaceMemberResponse(
            user_id=user.id,
            workspace_id=workspace_id,
            role=payload.role,
        )

    async def _require_role(
        self,
        workspace_id: UUID,
        user_id: UUID,
        allowed_roles: set[str],
    ) -> None:
        role = await self._repository.get_member_role(workspace_id, user_id)
        if role is None or role not in allowed_roles:
            raise ForbiddenError("Workspace access denied")
