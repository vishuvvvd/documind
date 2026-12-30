"""User management business operations."""

from documind.core.exceptions import NotFoundError
from documind.domain.repositories import UserRepository
from documind.infrastructure.database.models.user import User
from documind.modules.users.schemas import UpdateMeRequest, UserResponse


class UserService:
    def __init__(self, repository: UserRepository | None = None) -> None:
        self._repository = repository

    async def get_me(self, user: User) -> UserResponse:
        return UserResponse(
            id=user.id,
            email=user.email,
            display_name=user.display_name,
            is_active=user.is_active,
            created_at=user.created_at,
            updated_at=user.updated_at,
        )

    async def update_me(
        self,
        user: User,
        payload: UpdateMeRequest,
    ) -> UserResponse:
        display_name = payload.display_name.strip()
        if not display_name:
            raise ValueError("Display name cannot be blank")
        if self._repository is None:
            raise NotFoundError("User repository is unavailable")
        entity = await self._repository.update_profile(
            user.id,
            display_name=display_name,
        )
        if entity is None:
            raise NotFoundError("User not found")
        return UserResponse(
            id=entity.id,
            email=entity.email,
            display_name=entity.display_name,
            is_active=entity.is_active,
            created_at=entity.created_at,
            updated_at=entity.updated_at,
        )
