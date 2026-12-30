"""Fixed-size, overlap-aware, word-boundary chunker."""

import hashlib
import re
from uuid import UUID

from documind.ai.ingestion.chunkers.base import (
    ChunkConfig,
    DocumentChunk,
)
from documind.ai.ingestion.extractors.base import ExtractionResult

HEADING_PATTERN = re.compile(r"(?m)^#{1,6}\s+(.+)$")
TOKEN_PATTERN = re.compile(r"\w+(?:[-']\w+)*|[^\w\s]")


def estimate_token_count(text: str) -> int:
    """Provide a provider-independent token estimate for metadata."""

    return len(TOKEN_PATTERN.findall(text))


class FixedSizeChunker:
    """Chunk extracted text at word boundaries with configurable overlap."""

    def chunk(
        self,
        document_id: UUID,
        extraction: ExtractionResult,
        config: ChunkConfig,
    ) -> tuple[DocumentChunk, ...]:
        if extraction.status == "failed":
            return ()

        text, page_spans = self._flatten_pages(extraction)
        if not text:
            return ()

        chunks: list[DocumentChunk] = []
        cursor = 0
        order = 0

        while cursor < len(text):
            end_limit = min(cursor + config.chunk_size, len(text))
            end = self._word_boundary_before(text, cursor, end_limit)
            if end <= cursor:
                end = end_limit

            segment = text[cursor:end].strip()
            if not segment:
                break

            heading = self._nearest_heading(text, cursor)
            chunk_text = segment
            heading_context = None
            if heading and not segment.startswith("#"):
                heading_context = heading
                chunk_text = f"{heading}\n\n{segment}"

            chunk_id = hashlib.sha256(
                f"{document_id}:{order}:{chunk_text}".encode()
            ).hexdigest()
            chunks.append(
                DocumentChunk(
                    document_id=document_id,
                    chunk_id=chunk_id,
                    order=order,
                    text=chunk_text,
                    char_count=len(chunk_text),
                    token_count=estimate_token_count(chunk_text),
                    page_numbers=self._page_numbers(page_spans, cursor, end),
                    start_char=cursor,
                    end_char=end,
                    heading_context=heading_context,
                )
            )

            if end >= len(text):
                break
            order += 1

            cursor = end - config.overlap
            if cursor < 0:
                cursor = 0
            cursor = self._word_start_after(text, cursor)
            if cursor <= chunks[-1].start_char:
                cursor = end

        return tuple(chunks)

    @staticmethod
    def _flatten_pages(
        extraction: ExtractionResult,
    ) -> tuple[str, tuple[tuple[int, int, int], ...]]:
        parts: list[str] = []
        spans: list[tuple[int, int, int]] = []
        offset = 0
        for page in extraction.pages:
            if page.text:
                if parts:
                    parts.append("\n\n")
                    offset += 2
                start = offset
                parts.append(page.text)
                offset += len(page.text)
                spans.append((start, offset, page.page_number))
        return "".join(parts), tuple(spans)

    @staticmethod
    def _word_boundary_before(text: str, start: int, limit: int) -> int:
        if limit >= len(text):
            return len(text)
        window = text[start:limit]
        match_positions = [match.start() + start for match in re.finditer(r"\s+", window)]
        if not match_positions:
            return limit
        return max(match_positions)

    @staticmethod
    def _word_start_after(text: str, position: int) -> int:
        if position <= 0 or position >= len(text):
            return position
        while position < len(text) and text[position].isspace():
            position += 1
        return position

    @staticmethod
    def _nearest_heading(text: str, position: int) -> str | None:
        nearest: str | None = None
        for match in HEADING_PATTERN.finditer(text, 0, position + 1):
            nearest = match.group(0)
        return nearest

    @staticmethod
    def _page_numbers(
        spans: tuple[tuple[int, int, int], ...],
        start: int,
        end: int,
    ) -> tuple[int, ...]:
        numbers: list[int] = []
        for span_start, span_end, page_number in spans:
            if span_start < end and span_end > start and page_number not in numbers:
                numbers.append(page_number)
        return tuple(numbers)
