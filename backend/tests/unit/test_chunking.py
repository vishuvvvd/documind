"""Tests for fixed-size document chunking."""

from uuid import uuid4

import pytest

from documind.ai.ingestion.chunkers import (
    ChunkConfig,
    FixedSizeChunker,
)
from documind.ai.ingestion.extractors import (
    ExtractedPage,
    ExtractionMetadata,
    ExtractionResult,
)


def extraction_for(pages: list[ExtractedPage]) -> ExtractionResult:
    return ExtractionResult(
        status="success",
        pages=tuple(pages),
        metadata=ExtractionMetadata(
            document_type="txt",
            page_count=len(pages),
        ),
    )


def test_short_document_creates_one_chunk() -> None:
    document_id = uuid4()
    extraction = extraction_for(
        [ExtractedPage(page_number=1, text="A short document.")]
    )

    chunks = FixedSizeChunker().chunk(
        document_id,
        extraction,
        ChunkConfig(chunk_size=100, overlap=20),
    )

    assert len(chunks) == 1
    assert chunks[0].order == 0
    assert chunks[0].text == "A short document."
    assert chunks[0].char_count == len(chunks[0].text)
    assert chunks[0].token_count > 0
    assert chunks[0].page_numbers == (1,)


def test_chunks_preserve_overlap_order_and_page_metadata() -> None:
    document_id = uuid4()
    extraction = extraction_for(
        [
            ExtractedPage(page_number=1, text="alpha beta gamma delta"),
            ExtractedPage(page_number=2, text="epsilon zeta eta theta"),
        ]
    )

    chunks = FixedSizeChunker().chunk(
        document_id,
        extraction,
        ChunkConfig(chunk_size=20, overlap=8),
    )

    assert len(chunks) >= 2
    assert [chunk.order for chunk in chunks] == list(range(len(chunks)))
    assert all(chunk.document_id == document_id for chunk in chunks)
    assert chunks[0].page_numbers
    assert chunks[-1].page_numbers
    assert all(chunk.text.strip() for chunk in chunks)


def test_chunk_does_not_split_words() -> None:
    extraction = extraction_for(
        [ExtractedPage(page_number=1, text="one two three four five six")]
    )

    chunks = FixedSizeChunker().chunk(
        uuid4(),
        extraction,
        ChunkConfig(chunk_size=14, overlap=3),
    )

    assert all(
        not chunk.text.startswith(" ")
        and not chunk.text.endswith(" ")
        for chunk in chunks
    )
    assert "thr" not in chunks[0].text or "three" in chunks[0].text


def test_heading_context_is_preserved() -> None:
    extraction = extraction_for(
        [
            ExtractedPage(
                page_number=1,
                text="# Overview\n\nFirst paragraph. " + ("detail " * 30),
            )
        ]
    )

    chunks = FixedSizeChunker().chunk(
        uuid4(),
        extraction,
        ChunkConfig(chunk_size=90, overlap=20),
    )

    assert len(chunks) >= 2
    assert chunks[1].heading_context == "# Overview"
    assert chunks[1].text.startswith("# Overview")


def test_chunk_ids_are_deterministic() -> None:
    document_id = uuid4()
    extraction = extraction_for(
        [ExtractedPage(page_number=1, text="deterministic text")]
    )

    first = FixedSizeChunker().chunk(
        document_id,
        extraction,
        ChunkConfig(chunk_size=50, overlap=10),
    )
    second = FixedSizeChunker().chunk(
        document_id,
        extraction,
        ChunkConfig(chunk_size=50, overlap=10),
    )

    assert tuple(chunk.chunk_id for chunk in first) == tuple(
        chunk.chunk_id for chunk in second
    )
    assert len(first[0].chunk_id) == 64


@pytest.mark.parametrize(
    ("chunk_size", "overlap"),
    [
        (0, 0),
        (100, -1),
        (100, 100),
    ],
)
def test_invalid_chunk_configuration(chunk_size: int, overlap: int) -> None:
    with pytest.raises(ValueError):
        ChunkConfig(chunk_size=chunk_size, overlap=overlap)
