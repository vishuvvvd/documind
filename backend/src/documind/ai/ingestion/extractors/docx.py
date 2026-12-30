"""DOCX extraction preserving paragraphs and headings."""

from pathlib import Path
from zipfile import BadZipFile

from docx import Document as WordDocument
from docx.opc.exceptions import PackageNotFoundError

from documind.ai.ingestion.extractors.base import (
    ExtractedPage,
    ExtractionMetadata,
    ExtractionResult,
)


def normalize_whitespace(text: str) -> str:
    paragraphs = []
    for raw in text.replace("\r\n", "\n").replace("\r", "\n").split("\n"):
        normalized = " ".join(raw.split())
        if normalized:
            paragraphs.append(normalized)
    return "\n\n".join(paragraphs)


class DOCXExtractor:
    def extract(self, source: Path, filename: str | None = None) -> ExtractionResult:
        try:
            document = WordDocument(str(source))
            blocks: list[str] = []

            for paragraph in document.paragraphs:
                text = normalize_whitespace(paragraph.text)
                if not text:
                    continue
                style_name = paragraph.style.name if paragraph.style else ""
                if style_name.lower().startswith("heading"):
                    level = "".join(character for character in style_name if character.isdigit())
                    prefix = "#" * (int(level) if level else 1)
                    blocks.append(f"{prefix} {text}")
                else:
                    blocks.append(text)

            for table in document.tables:
                for row in table.rows:
                    cells = [
                        normalize_whitespace(cell.text)
                        for cell in row.cells
                        if normalize_whitespace(cell.text)
                    ]
                    if cells:
                        blocks.append(" | ".join(cells))

            properties = document.core_properties
            text = "\n\n".join(blocks).strip()
            page = ExtractedPage(
                page_number=1,
                text=text,
                metadata={"page_type": "logical_document"},
            )
            metadata = ExtractionMetadata(
                document_type="docx",
                title=str(properties.title).strip() if properties.title else None,
                author=str(properties.author).strip() if properties.author else None,
                subject=str(properties.subject).strip() if properties.subject else None,
                keywords=str(properties.keywords).strip() if properties.keywords else None,
                creator=str(properties.last_modified_by).strip()
                if properties.last_modified_by
                else None,
                page_count=1,
            )
        except (PackageNotFoundError, BadZipFile, OSError, ValueError) as exc:
            return ExtractionResult(
                status="failed",
                pages=(),
                metadata=ExtractionMetadata(document_type="docx", page_count=0),
                error=f"DOCX extraction failed: {exc.__class__.__name__}: {exc}",
            )

        if not text:
            return ExtractionResult(
                status="empty",
                pages=(page,),
                metadata=metadata,
                warnings=("The DOCX document contains no extractable text",),
            )
        return ExtractionResult(
            status="success",
            pages=(page,),
            metadata=metadata,
        )
