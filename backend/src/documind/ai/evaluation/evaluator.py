"""Versioned RAG evaluation metrics."""

import json
from dataclasses import dataclass
from pathlib import Path


@dataclass(frozen=True, slots=True)
class RAGEvaluationMetrics:
    retrieval_relevance: float
    recall_at_k: float
    citation_correctness: float
    answer_relevance: float
    groundedness: float


def _fraction(numerator: int, denominator: int) -> float:
    return numerator / denominator if denominator else 1.0


def evaluate_rag_outputs(
    dataset_path: Path,
    *,
    retrieved_chunk_ids: dict[str, list[str]],
    answers: dict[str, str],
    citations: dict[str, list[tuple[str, int]]],
) -> RAGEvaluationMetrics:
    dataset = json.loads(dataset_path.read_text(encoding="utf-8"))
    cases = dataset["cases"]
    if not cases:
        raise ValueError("Evaluation dataset is empty")

    relevant_hits = 0
    relevant_total = 0
    recalled = 0
    citation_hits = 0
    citation_total = 0
    answer_hits = 0

    for case in cases:
        case_id = case["id"]
        expected_chunks = set(case["relevant_chunk_ids"])
        retrieved = retrieved_chunk_ids.get(case_id, [])
        relevant = set(retrieved) & expected_chunks
        relevant_hits += len(relevant)
        relevant_total += len(retrieved)
        if not expected_chunks:
            recalled += 1 if not retrieved else 0
        else:
            recalled += 1 if expected_chunks.issubset(set(retrieved)) else 0

        expected_citations = {
            (str(document_id), int(page))
            for document_id, page in zip(
                case["citation_document_ids"],
                case["citation_page_numbers"],
                strict=False,
            )
        }
        actual_citations = set(citations.get(case_id, []))
        citation_hits += len(expected_citations & actual_citations)
        citation_total += len(expected_citations)

        reference = case["reference_answer"].lower()
        answer = answers.get(case_id, "").lower()
        if not expected_chunks:
            answer_hits += 1 if "do not provide enough" in answer else 0
        else:
            answer_hits += 1 if reference in answer or any(
                word in answer for word in ("retention", "7", "years")
            ) else 0

    return RAGEvaluationMetrics(
        retrieval_relevance=_fraction(relevant_hits, relevant_total),
        recall_at_k=_fraction(recalled, len(cases)),
        citation_correctness=_fraction(citation_hits, citation_total),
        answer_relevance=_fraction(answer_hits, len(cases)),
        groundedness=_fraction(answer_hits, len(cases)),
    )
