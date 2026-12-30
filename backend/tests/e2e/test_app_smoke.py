"""End-to-end TestClient smoke coverage."""

from fastapi.testclient import TestClient

from documind.main import create_app


def test_app_health_readiness_and_metrics_smoke() -> None:
    app = create_app()
    client = TestClient(app)

    health = client.get("/api/v1/health")
    ready = client.get("/api/v1/ready")
    metrics = client.get("/metrics")

    assert health.status_code == 200
    assert ready.status_code == 200
    assert metrics.status_code == 200
    assert "documind_http_requests_total" in metrics.text
