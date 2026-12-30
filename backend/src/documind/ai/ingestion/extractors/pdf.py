"""Incremental page-aware PDF text extraction."""

from pathlib import Path

from pypdf import PdfReader
from pypdf.errors import PyPdfError

from documind.ai.ingestion.extractors.base import (
    ExtractedPage,
    ExtractionMetadata,
    ExtractionResult,
    ExtractionStatus,
)


def _metadata_value(metadata: object, name: str) -> str | None:
    if metadata is None:
        return None
    value = getattr(metadata, name, None)
    return str(value).strip() if value is not None else None


def normalize_whitespace(text: str) -> str:
    lines = [line.strip() for line in text.replace("\r\n", "\n").replace("\r", "\n").split("\n")]
    normalized: list[str] = []
    previous_blank = False
    for line in lines:
        if not line:
            if normalized and not previous_blank:
                normalized.append("")
            previous_blank = True
            continue
        normalized.append(" ".join(line.split()))
        previous_blank = False
    return "\n".join(normalized).strip()


class PDFExtractor:
    def extract(self, source: Path, filename: str | None = None) -> ExtractionResult:
        try:
            with source.open("rb") as stream:
                reader = PdfReader(stream, strict=False)
                document_metadata = reader.metadata
                pages: list[ExtractedPage] = []
                warnings: list[str] = []

                for page_number, page in enumerate(reader.pages, start=1):
                    try:
                        text = normalize_whitespace(page.extract_text() or "")
                    except (PyPdfError, KeyError, ValueError) as exc:
                        text = ""
                        warnings.append(
                            f"Page {page_number} extraction failed: {exc.__class__.__name__}"
                        )
                    if not text:
                        warnings.append(f"Page {page_number} contains no extractable text")
                    pages.append(
                        ExtractedPage(
                            page_number=page_number,
                            text=text,
                            metadata={"page_type": "pdf"},
                        )
                    )

                metadata = ExtractionMetadata(
                    document_type="pdf",
                    title=_metadata_value(document_metadata, "title"),
                    author=_metadata_value(document_metadata, "author"),
                    subject=_metadata_value(document_metadata, "subject"),
                    keywords=_metadata_value(document_metadata, "keywords"),
                    creator=_metadata_value(document_metadata, "creator"),
                    producer=_metadata_value(document_metadata, "producer"),
                    page_count=len(pages),
                )
        except (PyPdfError, ValueError, OSError) as exc:
            return ExtractionResult(
                status="failed",
                pages=(),
                metadata=ExtractionMetadata(document_type="pdf", page_count=0),
                error=f"PDF extraction failed: {exc.__class__.__name__}: {exc}",
            )

        if not any(page.text for page in pages):
            status: ExtractionStatus = "empty"
            warnings.append("No extractable text found; scanned PDFs may require OCR")
        else:
            status = "success"
        return ExtractionResult(
            status=status,
            pages=tuple(pages),
            metadata=metadata,
            warnings=tuple(warnings),
        )
