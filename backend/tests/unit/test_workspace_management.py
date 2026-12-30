"""Unit tests for user and workspace management services."""

from unittest.mock import AsyncMock
from uuid import uuid4

import pytest
from pydantic import ValidationError

from documind.core.exceptions import ForbiddenError
from documind.domain.entities import Workspace
from documind.modules.users.service import UserService
from documind.modules.workspaces.schemas import (
    CreateWorkspaceRequest,
    UpdateWorkspaceRequest,
)
from documind.modules.workspaces.service import WorkspaceService


def test_workspace_slug_validation() -> None:
    with pytest.raises(ValidationError):
        CreateWorkspaceRequest(name="Engineering", slug="Invalid Slug")


def test_workspace_partial_update_rejects_unknown_fields() -> None:
    with pytest.raises(ValidationError):
        UpdateWorkspaceRequest.model_validate({"unknown": "value"})


@pytest.mark.asyncio
async def test_user_get_me_maps_response() -> None:
    from documind.infrastructure.database.models.user import User

    user = User(
        id=uuid4(),
        email="ada@example.com",
        display_name="Ada",
        is_active=True,
    )
    response = await UserService().get_me(user)

    assert response.email == "ada@example.com"
    assert response.display_name == "Ada"


@pytest.mark.asyncio
async def test_workspace_access_is_denied_for_non_member() -> None:
    repository = AsyncMock()
    repository.is_member.return_value = False
    service = WorkspaceService(repository, AsyncMock())
    workspace_id = uuid4()
    user_id = uuid4()

    with pytest.raises(ForbiddenError):
        await service.get(workspace_id, user_id)


@pytest.mark.asyncio
async def test_workspace_create_sets_owner_membership() -> None:
    repository = AsyncMock()
    repository.get_by_slug.return_value = None
    repository.create.return_value = Workspace(
        id=uuid4(),
        owner_id=uuid4(),
        name="Engineering",
        slug="engineering",
    )
    repository.add_member.return_value = True
    service = WorkspaceService(repository, AsyncMock())
    owner_id = repository.create.return_value.owner_id

    response = await service.create(
        owner_id,
        CreateWorkspaceRequest(name="Engineering", slug="engineering"),
    )

    assert response.slug == "engineering"
    repository.add_member.assert_awaited_once_with(
        response.id,
        owner_id,
        role="owner",
    )
