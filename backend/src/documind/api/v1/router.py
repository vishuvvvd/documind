from fastapi import APIRouter

from documind.api.v1.endpoints.auth import router as auth_router
from documind.api.v1.endpoints.chat import router as chat_router
from documind.api.v1.endpoints.conversations import router as conversations_router
from documind.api.v1.endpoints.documents import router as documents_router
from documind.api.v1.endpoints.health import router as health_router
from documind.api.v1.endpoints.users import router as users_router
from documind.api.v1.endpoints.workspaces import router as workspaces_router

router = APIRouter()
router.include_router(health_router, tags=["health"])
router.include_router(auth_router)
router.include_router(users_router)
router.include_router(workspaces_router)
router.include_router(documents_router)
router.include_router(chat_router)
router.include_router(conversations_router)
