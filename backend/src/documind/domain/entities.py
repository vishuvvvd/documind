"""Persistence-neutral domain entities and invariants."""

from dataclasses import dataclass
from datetime import datetime
from uuid import UUID


@dataclass(frozen=True, slots=True)
class Page[T]:
    """A page of domain entities."""

    items: tuple[T, ...]
    total: int
    offset: int
    limit: int


@dataclass(frozen=True, slots=True)
class User:
    id: UUID
    email: str
    display_name: str
    is_active: bool
    password_hash: str | None = None
    created_at: datetime | None = None
    updated_at: datetime | None = None

    def __post_init__(self) -> None:
        email = self.email.strip().lower()
        name = self.display_name.strip()
        if "@" not in email or len(email) > 320:
            raise ValueError("A valid email address is required")
        if not name:
            raise ValueError("A display name is required")
        object.__setattr__(self, "email", email)
        object.__setattr__(self, "display_name", name)


@dataclass(frozen=True, slots=True)
class Workspace:
    id: UUID
    owner_id: UUID
    name: str
    slug: str
    created_at: datetime | None = None
    updated_at: datetime | None = None

    def __post_init__(self) -> None:
        name = self.name.strip()
        slug = self.slug.strip().lower()
        if not name:
            raise ValueError("A workspace name is required")
        if len(slug) < 2:
            raise ValueError("A workspace slug must contain at least two characters")
        object.__setattr__(self, "name", name)
        object.__setattr__(self, "slug", slug)


@dataclass(frozen=True, slots=True)
class Document:
    id: UUID
    workspace_id: UUID
    uploaded_by_id: UUID | None
    title: str
    original_filename: str
    mime_type: str
    size_bytes: int
    status: str
    storage_provider: str = "local"
    storage_reference: str = ""
    checksum_sha256: str | None = None
    processing_metadata: dict[str, object] | None = None
    error_message: str | None = None
    created_at: datetime | None = None
    updated_at: datetime | None = None

    def __post_init__(self) -> None:
        if not self.title.strip():
            raise ValueError("A document title is required")
        if not self.original_filename.strip():
            raise ValueError("An original filename is required")
        if self.size_bytes < 0:
            raise ValueError("Document size cannot be negative")
        if self.status not in {"pending", "processing", "ready", "failed", "deleted"}:
            raise ValueError("Invalid document status")
        if not self.storage_reference.strip():
            raise ValueError("A storage reference is required")


@dataclass(frozen=True, slots=True)
class Conversation:
    id: UUID
    workspace_id: UUID
    created_by_id: UUID | None
    title: str
    status: str
    created_at: datetime | None = None
    updated_at: datetime | None = None

    def __post_init__(self) -> None:
        if not self.title.strip():
            raise ValueError("A conversation title is required")
        if self.status not in {"active", "archived", "deleted"}:
            raise ValueError("Invalid conversation status")
