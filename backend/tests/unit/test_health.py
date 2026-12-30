from fastapi.testclient import TestClient

from documind.core.exceptions import ForbiddenError
from documind.main import app, create_app


def test_health_endpoint() -> None:
    client = TestClient(app)
    response = client.get("/api/v1/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_readiness_endpoint() -> None:
    client = TestClient(app)
    response = client.get("/api/v1/ready")

    assert response.status_code == 200
    assert response.json() == {"status": "ready"}


def test_request_id_header() -> None:
    client = TestClient(app)
    response = client.get("/api/v1/health", headers={"X-Request-ID": "test-request-123"})

    assert response.status_code == 200
    assert response.headers["X-Request-ID"] == "test-request-123"


def test_application_error_response() -> None:
    test_app = create_app()

    @test_app.get("/test-forbidden")
    async def forbidden() -> None:
        raise ForbiddenError()

    client = TestClient(test_app)
    response = client.get("/test-forbidden")

    assert response.status_code == 403
    assert response.json()["code"] == "forbidden"
    assert "request_id" in response.json()


def test_validation_error_response() -> None:
    test_app = create_app()

    @test_app.get("/test-validation")
    async def validate(value: int) -> dict[str, int]:
        return {"value": value}

    client = TestClient(test_app)
    response = client.get("/test-validation", params={"value": "not-an-integer"})

    assert response.status_code == 422
    assert response.json()["code"] == "validation_error"
