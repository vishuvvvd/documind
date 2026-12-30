"""Tests for versioned RAG evaluation metrics."""

from pathlib import Path

from documind.ai.evaluation import evaluate_rag_outputs


def test_versioned_evaluation_dataset_metrics() -> None:
    dataset = Path("evaluation/datasets/rag_v1.json")
    metrics = evaluate_rag_outputs(
        dataset,
        retrieved_chunk_ids={
            "grounded-policy": ["policy-retention-chunk"],
            "insufficient-context": [],
        },
        answers={
            "grounded-policy": "The retention period is 7 years.",
            "insufficient-context": "The documents do not provide enough information.",
        },
        citations={
            "grounded-policy": [("policy-document", 3)],
            "insufficient-context": [],
        },
    )

    assert metrics.retrieval_relevance == 1.0
    assert metrics.recall_at_k == 1.0
    assert metrics.citation_correctness == 1.0
    assert metrics.answer_relevance == 1.0
    assert metrics.groundedness == 1.0
