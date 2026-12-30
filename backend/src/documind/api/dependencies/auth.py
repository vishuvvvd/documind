"""FastAPI authentication and workspace authorization dependencies."""

from collections.abc import Callable
from uuid import UUID

import jwt
from fastapi import Depends, Request
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from documind.core.auth_tokens import decode_access_token
from documind.core.config import get_settings
from documind.core.exceptions import ForbiddenError, UnauthorizedError
from documind.infrastructure.database.models.user import User
from documind.infrastructure.database.models.workspace_membership import WorkspaceMembership
from documind.infrastructure.database.session import get_db_session


async def get_current_user(
    request: Request,
    session: AsyncSession = Depends(get_db_session),  # noqa: B008
) -> User:
    settings = get_settings()
    token = request.cookies.get(settings.access_cookie_name)
    authorization = request.headers.get("Authorization")
    if token is None and authorization and authorization.startswith("Bearer "):
        token = authorization.removeprefix("Bearer ").strip()
    if not token:
        raise UnauthorizedError()

    try:
        user_id = decode_access_token(settings, token)
    except jwt.PyJWTError as exc:
        raise UnauthorizedError("Invalid or expired access token") from exc

    user = await session.get(User, user_id)
    if user is None or not user.is_active:
        raise UnauthorizedError()
    return user


ROLE_RANK = {"viewer": 1, "member": 2, "admin": 3, "owner": 4}


def require_workspace_role(minimum_role: str) -> Callable[..., object]:
    minimum = ROLE_RANK.get(minimum_role)
    if minimum is None:
        raise ValueError("Invalid workspace role")

    async def dependency(
        workspace_id: UUID,
        user: User = Depends(get_current_user),  # noqa: B008
        session: AsyncSession = Depends(get_db_session),  # noqa: B008
    ) -> WorkspaceMembership:
        membership = (
            await session.execute(
                select(WorkspaceMembership).where(
                    WorkspaceMembership.workspace_id == workspace_id,
                    WorkspaceMembership.user_id == user.id,
                )
            )
        ).scalar_one_or_none()
        if membership is None or ROLE_RANK[membership.role] < minimum:
            raise ForbiddenError("Workspace access denied")
        return membership

    return dependency
