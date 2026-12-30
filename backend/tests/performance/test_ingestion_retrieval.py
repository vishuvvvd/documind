"""Small local performance regression tests."""

import time

from documind.ai.ingestion.chunkers import ChunkConfig, FixedSizeChunker
from documind.ai.ingestion.extractors import (
    ExtractedPage,
    ExtractionMetadata,
    ExtractionResult,
)


def test_chunking_throughput_for_large_document() -> None:
    extraction = ExtractionResult(
        status="success",
        pages=(
            ExtractedPage(
                page_number=1,
                text=("paragraph " * 5000),
            ),
        ),
        metadata=ExtractionMetadata(document_type="txt", page_count=1),
    )
    started = time.perf_counter()
    chunks = FixedSizeChunker().chunk(
        __import__("uuid").uuid4(),
        extraction,
        ChunkConfig(chunk_size=2000, overlap=200),
    )
    elapsed = time.perf_counter() - started

    assert chunks
    assert elapsed < 2.0
