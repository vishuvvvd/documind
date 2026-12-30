"""Tests for structured PDF, DOCX and text extraction."""

from pathlib import Path
from unittest.mock import AsyncMock
from uuid import uuid4

import pytest
from docx import Document as WordDocument
from pypdf import PdfWriter

from documind.ai.ingestion.extractors.docx import DOCXExtractor
from documind.ai.ingestion.extractors.pdf import PDFExtractor
from documind.ai.ingestion.extractors.text import TextExtractor
from documind.ai.ingestion.pipeline import ExtractionPipeline
from documind.domain.entities import Document


def test_plain_text_is_page_aware_and_normalized(tmp_path: Path) -> None:
    source = tmp_path / "notes.txt"
    source.write_text(
        "Heading\n\nThis   is a  paragraph.\n\fSecond page\r\nText",
        encoding="utf-8",
    )

    result = TextExtractor().extract(source, "notes.txt")

    assert result.status == "success"
    assert len(result.pages) == 2
    assert result.pages[0].page_number == 1
    assert "This is a paragraph." in result.pages[0].text
    assert result.pages[1].page_number == 2
    assert "Second page" in result.pages[1].text


def test_plain_text_replaces_invalid_utf8(tmp_path: Path) -> None:
    source = tmp_path / "invalid.txt"
    source.write_bytes(b"valid\xfftext")

    result = TextExtractor().extract(source, "invalid.txt")

    assert result.status == "success"
    assert "\ufffd" in result.text
    assert "replacement" in " ".join(result.warnings).lower()


def test_empty_text_document_is_reported(tmp_path: Path) -> None:
    source = tmp_path / "empty.txt"
    source.write_text("", encoding="utf-8")

    result = TextExtractor().extract(source, "empty.txt")

    assert result.status == "empty"
    assert result.pages[0].text == ""


def test_corrupted_pdf_is_reported(tmp_path: Path) -> None:
    source = tmp_path / "corrupt.pdf"
    source.write_bytes(b"%PDF-1.7 broken")

    result = PDFExtractor().extract(source, "corrupt.pdf")

    assert result.status == "failed"
    assert result.error is not None
    assert "PDF extraction failed" in result.error


def test_pdf_preserves_pages_and_metadata(tmp_path: Path) -> None:
    source = tmp_path / "blank.pdf"
    writer = PdfWriter()
    writer.add_blank_page(width=612, height=792)
    writer.add_blank_page(width=612, height=792)
    writer.add_metadata(
        {
            "/Title": "Quarterly Report",
            "/Author": "DocuMind",
        }
    )
    with source.open("wb") as stream:
        writer.write(stream)

    result = PDFExtractor().extract(source, "blank.pdf")

    assert result.status == "empty"
    assert result.metadata.title == "Quarterly Report"
    assert result.metadata.author == "DocuMind"
    assert result.metadata.page_count == 2
    assert len(result.pages) == 2
    assert "OCR" in " ".join(result.warnings)


def test_docx_preserves_heading_and_paragraph(tmp_path: Path) -> None:
    source = tmp_path / "document.docx"
    document = WordDocument()
    document.core_properties.title = "Architecture"
    document.core_properties.author = "DocuMind"
    document.add_heading("Overview", level=1)
    document.add_paragraph("This paragraph has   irregular spacing.")
    document.save(source)

    result = DOCXExtractor().extract(source, "document.docx")

    assert result.status == "success"
    assert result.metadata.title == "Architecture"
    assert "# Overview" in result.text
    assert "This paragraph has irregular spacing." in result.text


def test_corrupted_docx_is_reported(tmp_path: Path) -> None:
    source = tmp_path / "corrupt.docx"
    source.write_bytes(b"not a zip package")

    result = DOCXExtractor().extract(source, "corrupt.docx")

    assert result.status == "failed"
    assert result.error is not None


@pytest.mark.asyncio
async def test_pipeline_records_extraction_status(tmp_path: Path) -> None:
    source = tmp_path / "notes.txt"
    source.write_text("Page text", encoding="utf-8")
    repository = AsyncMock()
    document = Document(
        id=uuid4(),
        workspace_id=uuid4(),
        uploaded_by_id=uuid4(),
        title="notes",
        original_filename="notes.txt",
        mime_type="text/plain",
        size_bytes=9,
        status="pending",
        storage_provider="local",
        storage_reference=str(source),
    )

    result = await ExtractionPipeline(repository).extract(document)

    assert result.status == "success"
    assert repository.update_status.await_count == 2
