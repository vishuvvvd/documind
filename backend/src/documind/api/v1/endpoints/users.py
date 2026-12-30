"""User management endpoints."""

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from documind.api.dependencies.auth import get_current_user
from documind.infrastructure.database.models.user import User
from documind.infrastructure.database.session import get_db_session
from documind.infrastructure.repositories.sqlalchemy import SQLAlchemyUserRepository
from documind.modules.users.schemas import UpdateMeRequest, UserResponse
from documind.modules.users.service import UserService

router = APIRouter(prefix="/users", tags=["users"])


@router.get("/me", response_model=UserResponse)
async def get_me(user: User = Depends(get_current_user)) -> UserResponse:  # noqa: B008
    service = UserService()
    return await service.get_me(user)


@router.patch("/me", response_model=UserResponse)
async def patch_me(
    payload: UpdateMeRequest,
    user: User = Depends(get_current_user),  # noqa: B008
    session: AsyncSession = Depends(get_db_session),  # noqa: B008
) -> UserResponse:
    service = UserService(SQLAlchemyUserRepository(session))
    return await service.update_me(user, payload)
