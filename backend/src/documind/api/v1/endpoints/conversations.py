"""Conversation management endpoints."""

from uuid import UUID

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from documind.api.dependencies.auth import get_current_user
from documind.core.exceptions import ForbiddenError, NotFoundError
from documind.infrastructure.database.models.conversation import Conversation
from documind.infrastructure.database.models.message import Message
from documind.infrastructure.database.models.user import User
from documind.infrastructure.database.models.workspace_membership import WorkspaceMembership
from documind.infrastructure.database.session import get_db_session

router = APIRouter(prefix="/conversations", tags=["conversations"])


class CreateConversationRequest(BaseModel):
    workspace_id: UUID
    title: str = Field(min_length=1, max_length=500)


class ConversationResponse(BaseModel):
    id: UUID
    workspace_id: UUID
    title: str
    status: str


class ConversationPageResponse(BaseModel):
    items: list[ConversationResponse]
    total: int
    offset: int
    limit: int


class MessageResponse(BaseModel):
    id: UUID
    role: str
    content: str
    sequence: int
    citations: list[dict[str, object]]
    metadata: dict[str, object]


@router.post("", status_code=201, response_model=ConversationResponse)
async def create_conversation(
    payload: CreateConversationRequest,
    user: User = Depends(get_current_user),  # noqa: B008
    session: AsyncSession = Depends(get_db_session),  # noqa: B008
) -> ConversationResponse:
    membership = (
        await session.execute(
            select(WorkspaceMembership.id).where(
                WorkspaceMembership.workspace_id == payload.workspace_id,
                WorkspaceMembership.user_id == user.id,
            )
        )
    ).scalar_one_or_none()
    if membership is None:
        raise ForbiddenError("Workspace access denied")
    conversation = Conversation(
        workspace_id=payload.workspace_id,
        created_by_id=user.id,
        title=payload.title,
        status="active",
    )
    session.add(conversation)
    await session.flush()
    return ConversationResponse(
        id=conversation.id,
        workspace_id=conversation.workspace_id,
        title=conversation.title,
        status=conversation.status,
    )


@router.get("", response_model=ConversationPageResponse)
async def list_conversations(
    workspace_id: UUID = Query(...),  # noqa: B008
    offset: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=100),
    user: User = Depends(get_current_user),  # noqa: B008
    session: AsyncSession = Depends(get_db_session),  # noqa: B008
) -> ConversationPageResponse:
    membership = (
        await session.execute(
            select(WorkspaceMembership.id).where(
                WorkspaceMembership.workspace_id == workspace_id,
                WorkspaceMembership.user_id == user.id,
            )
        )
    ).scalar_one_or_none()
    if membership is None:
        raise ForbiddenError("Workspace access denied")

    statement = select(Conversation).where(
        Conversation.workspace_id == workspace_id,
        Conversation.status != "deleted",
    )
    total = int(
        (
            await session.execute(
                select(func.count()).select_from(statement.subquery())
            )
        ).scalar_one()
    )
    rows = (
        await session.execute(
            statement.order_by(Conversation.updated_at.desc())
            .offset(offset)
            .limit(limit)
        )
    ).scalars().all()
    return ConversationPageResponse(
        items=[
            ConversationResponse(
                id=row.id,
                workspace_id=row.workspace_id,
                title=row.title,
                status=row.status,
            )
            for row in rows
        ],
        total=total,
        offset=offset,
        limit=limit,
    )


async def _get_member_conversation(
    session: AsyncSession,
    workspace_id: UUID,
    conversation_id: UUID,
    user_id: UUID,
) -> Conversation:
    membership = (
        await session.execute(
            select(WorkspaceMembership.id).where(
                WorkspaceMembership.workspace_id == workspace_id,
                WorkspaceMembership.user_id == user_id,
            )
        )
    ).scalar_one_or_none()
    if membership is None:
        raise ForbiddenError("Workspace access denied")
    conversation = await session.get(Conversation, conversation_id)
    if conversation is None or conversation.workspace_id != workspace_id:
        raise NotFoundError("Conversation not found")
    return conversation


@router.get("/{conversation_id}", response_model=ConversationResponse)
async def get_conversation(
    conversation_id: UUID,
    workspace_id: UUID = Query(...),  # noqa: B008
    user: User = Depends(get_current_user),  # noqa: B008
    session: AsyncSession = Depends(get_db_session),  # noqa: B008
) -> ConversationResponse:
    conversation = await _get_member_conversation(
        session,
        workspace_id,
        conversation_id,
        user.id,
    )
    return ConversationResponse(
        id=conversation.id,
        workspace_id=conversation.workspace_id,
        title=conversation.title,
        status=conversation.status,
    )


@router.get("/{conversation_id}/messages")
async def list_conversation_messages(
    conversation_id: UUID,
    workspace_id: UUID = Query(...),  # noqa: B008
    offset: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=100),
    user: User = Depends(get_current_user),  # noqa: B008
    session: AsyncSession = Depends(get_db_session),  # noqa: B008
) -> dict[str, object]:
    conversation = await _get_member_conversation(
        session,
        workspace_id,
        conversation_id,
        user.id,
    )
    statement = select(Message).where(Message.conversation_id == conversation.id)
    total = int(
        (
            await session.execute(
                select(func.count()).select_from(statement.subquery())
            )
        ).scalar_one()
    )
    rows = (
        await session.execute(
            statement.order_by(Message.sequence.asc()).offset(offset).limit(limit)
        )
    ).scalars().all()
    return {
        "items": [
            MessageResponse(
                id=row.id,
                role=row.role,
                content=row.content,
                sequence=row.sequence,
                citations=row.citations,
                metadata=row.metadata_,
            ).model_dump()
            for row in rows
        ],
        "total": total,
        "offset": offset,
        "limit": limit,
    }


@router.delete("/{conversation_id}", status_code=204)
async def delete_conversation(
    conversation_id: UUID,
    workspace_id: UUID = Query(...),  # noqa: B008
    user: User = Depends(get_current_user),  # noqa: B008
    session: AsyncSession = Depends(get_db_session),  # noqa: B008
) -> None:
    membership = (
        await session.execute(
            select(WorkspaceMembership.role).where(
                WorkspaceMembership.workspace_id == workspace_id,
                WorkspaceMembership.user_id == user.id,
            )
        )
    ).scalar_one_or_none()
    if membership not in {"owner", "admin"}:
        raise ForbiddenError("Only workspace owners and admins can delete conversations")
    conversation = await session.get(Conversation, conversation_id)
    if conversation is None or conversation.workspace_id != workspace_id:
        raise NotFoundError("Conversation not found")
    await session.delete(conversation)
