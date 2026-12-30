"""Incremental plain-text extraction."""

from pathlib import Path

from documind.ai.ingestion.extractors.base import (
    ExtractedPage,
    ExtractionMetadata,
    ExtractionResult,
)


def normalize_whitespace(text: str) -> str:
    blocks: list[str] = []
    for block in text.replace("\r\n", "\n").replace("\r", "\n").split("\n\n"):
        normalized_lines = [
            " ".join(line.split())
            for line in block.split("\n")
            if line.strip()
        ]
        if normalized_lines:
            blocks.append("\n".join(normalized_lines))
    return "\n\n".join(blocks).strip()


class TextExtractor:
    def extract(self, source: Path, filename: str | None = None) -> ExtractionResult:
        warnings: list[str] = []
        pages: list[ExtractedPage] = []
        page_parts: list[str] = []

        try:
            with source.open("r", encoding="utf-8", errors="strict") as stream:
                for line in stream:
                    if "\f" in line:
                        before, after = line.split("\f", 1)
                        page_parts.append(before)
                        pages.append(
                            ExtractedPage(
                                page_number=len(pages) + 1,
                                text=normalize_whitespace("".join(page_parts)),
                            )
                        )
                        page_parts = [after]
                    else:
                        page_parts.append(line)
        except UnicodeDecodeError:
            warnings.append(
                "Invalid UTF-8 data was replaced with the Unicode replacement character"
            )
            page_parts = []
            pages = []
            with source.open("r", encoding="utf-8", errors="replace") as stream:
                for line in stream:
                    if "\f" in line:
                        before, after = line.split("\f", 1)
                        page_parts.append(before)
                        pages.append(
                            ExtractedPage(
                                page_number=len(pages) + 1,
                                text=normalize_whitespace("".join(page_parts)),
                            )
                        )
                        page_parts = [after]
                    else:
                        page_parts.append(line)
        except OSError as exc:
            return ExtractionResult(
                status="failed",
                pages=(),
                metadata=ExtractionMetadata(document_type="txt", page_count=0),
                error=f"Text extraction failed: {exc.__class__.__name__}: {exc}",
            )

        if page_parts:
            pages.append(
                ExtractedPage(
                    page_number=len(pages) + 1,
                    text=normalize_whitespace("".join(page_parts)),
                )
            )
        if not pages:
            pages = [ExtractedPage(page_number=1, text="", metadata={"encoding": "utf-8"})]

        text_pages = [page for page in pages if page.text]
        metadata = ExtractionMetadata(
            document_type="txt",
            title=filename,
            page_count=len(pages),
            extra={"encoding": "utf-8"},
        )
        if not text_pages:
            return ExtractionResult(
                status="empty",
                pages=tuple(pages),
                metadata=metadata,
                warnings=tuple(warnings) or ("The text document is empty",),
            )
        return ExtractionResult(
            status="success",
            pages=tuple(pages),
            metadata=metadata,
            warnings=tuple(warnings),
        )
