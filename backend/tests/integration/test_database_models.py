"""Tests for database model metadata and migration constraints."""

from documind.infrastructure.database import models as _models  # noqa: F401
from documind.infrastructure.database.base import Base


def test_database_model_table_names() -> None:
    assert {
        "users",
        "workspaces",
        "workspace_memberships",
        "documents",
        "conversations",
        "messages",
        "audit_logs",
    } <= set(Base.metadata.tables)


def test_document_membership_relationship_metadata() -> None:
    document_table = Base.metadata.tables["documents"]
    membership_table = Base.metadata.tables["workspace_memberships"]

    assert "workspace_id" in document_table.c
    assert "workspace_id" in membership_table.c
    assert "user_id" in membership_table.c
