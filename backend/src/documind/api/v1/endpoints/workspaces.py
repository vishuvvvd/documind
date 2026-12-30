"""Workspace management endpoints."""

from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from documind.api.dependencies.auth import get_current_user
from documind.infrastructure.database.models.user import User
from documind.infrastructure.database.session import get_db_session
from documind.infrastructure.repositories.sqlalchemy import (
    SQLAlchemyUserRepository,
    SQLAlchemyWorkspaceRepository,
)
from documind.modules.workspaces.schemas import (
    AddWorkspaceMemberRequest,
    CreateWorkspaceRequest,
    UpdateWorkspaceRequest,
    WorkspaceMemberResponse,
    WorkspacePageResponse,
    WorkspaceResponse,
)
from documind.modules.workspaces.service import WorkspaceService

router = APIRouter(prefix="/workspaces", tags=["workspaces"])


def _service(session: AsyncSession) -> WorkspaceService:
    return WorkspaceService(
        SQLAlchemyWorkspaceRepository(session),
        SQLAlchemyUserRepository(session),
    )


@router.post("", status_code=201, response_model=WorkspaceResponse)
async def create_workspace(
    payload: CreateWorkspaceRequest,
    user: User = Depends(get_current_user),  # noqa: B008
    session: AsyncSession = Depends(get_db_session),  # noqa: B008
) -> WorkspaceResponse:
    return await _service(session).create(user.id, payload)


@router.get("", response_model=WorkspacePageResponse)
async def list_workspaces(
    offset: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=100),
    user: User = Depends(get_current_user),  # noqa: B008
    session: AsyncSession = Depends(get_db_session),  # noqa: B008
) -> WorkspacePageResponse:
    return await _service(session).list(user.id, offset=offset, limit=limit)


@router.get("/{workspace_id}", response_model=WorkspaceResponse)
async def get_workspace(
    workspace_id: UUID,
    user: User = Depends(get_current_user),  # noqa: B008
    session: AsyncSession = Depends(get_db_session),  # noqa: B008
) -> WorkspaceResponse:
    return await _service(session).get(workspace_id, user.id)


@router.patch("/{workspace_id}", response_model=WorkspaceResponse)
async def patch_workspace(
    workspace_id: UUID,
    payload: UpdateWorkspaceRequest,
    user: User = Depends(get_current_user),  # noqa: B008
    session: AsyncSession = Depends(get_db_session),  # noqa: B008
) -> WorkspaceResponse:
    return await _service(session).update(workspace_id, user.id, payload)


@router.post("/{workspace_id}/members", status_code=201)
async def add_workspace_member(
    workspace_id: UUID,
    payload: AddWorkspaceMemberRequest,
    user: User = Depends(get_current_user),  # noqa: B008
    session: AsyncSession = Depends(get_db_session),  # noqa: B008
) -> WorkspaceMemberResponse:
    return await _service(session).add_member(workspace_id, user.id, payload)
