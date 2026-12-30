"""Common document extraction interface and structured result types."""

from dataclasses import dataclass, field
from pathlib import Path
from typing import Literal, Protocol


@dataclass(frozen=True, slots=True)
class ExtractedPage:
    page_number: int
    text: str
    metadata: dict[str, str] = field(default_factory=dict)


@dataclass(frozen=True, slots=True)
class ExtractionMetadata:
    document_type: str
    title: str | None = None
    author: str | None = None
    subject: str | None = None
    keywords: str | None = None
    creator: str | None = None
    producer: str | None = None
    page_count: int = 0
    extra: dict[str, str] = field(default_factory=dict)


ExtractionStatus = Literal["success", "empty", "failed"]


@dataclass(frozen=True, slots=True)
class ExtractionResult:
    status: ExtractionStatus
    pages: tuple[ExtractedPage, ...]
    metadata: ExtractionMetadata
    warnings: tuple[str, ...] = ()
    error: str | None = None

    @property
    def text(self) -> str:
        return "\n\n".join(
            page.text
            for page in self.pages
            if page.text
        )


class DocumentExtractor(Protocol):
    def extract(self, source: Path, filename: str | None = None) -> ExtractionResult: ...
