"""Document text cleaners."""

from dataclasses import dataclass
from typing import Literal, Protocol

from documind.ai.ingestion.extractors.base import (
    ExtractedPage,
    ExtractionResult,
)


@dataclass(frozen=True, slots=True)
class CleanedText:
    text: str
    warnings: tuple[str, ...] = ()


class TextCleaner(Protocol):
    def clean(self, extraction: ExtractionResult) -> ExtractionResult: ...


class DefaultTextCleaner:
    """Normalize extraction output without changing page or heading structure."""

    def clean(self, extraction: ExtractionResult) -> ExtractionResult:
        pages: list[ExtractedPage] = []
        warnings = list(extraction.warnings)
        for page in extraction.pages:
            text = page.text.replace("\x00", "")
            lines = [
                " ".join(line.split())
                for line in text.replace("\r\n", "\n").replace("\r", "\n").split("\n")
            ]
            normalized_lines: list[str] = []
            previous_blank = False
            for line in lines:
                if not line:
                    if normalized_lines and not previous_blank:
                        normalized_lines.append("")
                    previous_blank = True
                else:
                    normalized_lines.append(line)
                    previous_blank = False
            cleaned = "\n".join(normalized_lines).strip()
            if cleaned != page.text:
                warnings.append(f"Page {page.page_number} whitespace was normalized")
            pages.append(
                ExtractedPage(
                    page_number=page.page_number,
                    text=cleaned,
                    metadata=page.metadata,
                )
            )

        if extraction.status == "empty":
            status: Literal["success", "empty", "failed"] = "empty"
        elif extraction.status == "failed":
            status = "failed"
        else:
            status = "success" if any(page.text for page in pages) else "empty"
        return ExtractionResult(
            status=status,
            pages=tuple(pages),
            metadata=extraction.metadata,
            warnings=tuple(dict.fromkeys(warnings)),
            error=extraction.error,
        )
