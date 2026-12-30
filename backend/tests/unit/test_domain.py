"""Tests for persistence-neutral domain behavior."""

import pytest

from documind.domain.entities import Conversation, Document, User, Workspace


def test_user_normalizes_email_and_name() -> None:
    user = User(
        id="00000000-0000-0000-0000-000000000001",
        email="  User@Example.COM ",
        display_name="  Ada Lovelace ",
        is_active=True,
    )
    assert user.email == "user@example.com"
    assert user.display_name == "Ada Lovelace"


def test_invalid_user_is_rejected() -> None:
    with pytest.raises(ValueError, match="valid email"):
        User(
            id="00000000-0000-0000-0000-000000000001",
            email="invalid",
            display_name="Ada",
            is_active=True,
        )


def test_workspace_and_conversation_rules() -> None:
    workspace = Workspace(
        id="00000000-0000-0000-0000-000000000002",
        owner_id="00000000-0000-0000-0000-000000000001",
        name="  Engineering ",
        slug="  Engineering ",
    )
    conversation = Conversation(
        id="00000000-0000-0000-0000-000000000003",
        workspace_id=workspace.id,
        created_by_id=workspace.owner_id,
        title="Q&A",
        status="active",
    )
    assert workspace.slug == "engineering"
    assert conversation.workspace_id == workspace.id


def test_document_rejects_negative_size_and_invalid_status() -> None:
    common = {
        "id": "00000000-0000-0000-0000-000000000004",
        "workspace_id": "00000000-0000-0000-0000-000000000002",
        "uploaded_by_id": "00000000-0000-0000-0000-000000000001",
        "title": "Guide",
        "original_filename": "guide.pdf",
        "mime_type": "application/pdf",
        "storage_provider": "s3",
        "storage_reference": "s3://bucket/guide.pdf",
    }

    with pytest.raises(ValueError, match="cannot be negative"):
        Document(size_bytes=-1, status="pending", **common)

    with pytest.raises(ValueError, match="Invalid document status"):
        Document(size_bytes=10, status="unknown", **common)
