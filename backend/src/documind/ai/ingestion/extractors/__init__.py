"""Document extractors."""

from documind.ai.ingestion.extractors.base import (
    DocumentExtractor,
    ExtractedPage,
    ExtractionMetadata,
    ExtractionResult,
)
from documind.ai.ingestion.extractors.docx import DOCXExtractor
from documind.ai.ingestion.extractors.pdf import PDFExtractor
from documind.ai.ingestion.extractors.text import TextExtractor

__all__ = [
    "DOCXExtractor",
    "DocumentExtractor",
    "ExtractedPage",
    "ExtractionMetadata",
    "ExtractionResult",
    "PDFExtractor",
    "TextExtractor",
]
