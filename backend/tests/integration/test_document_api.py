"""Integration tests for document API routing."""

from fastapi.testclient import TestClient

from documind.infrastructure.database.session import get_db_session
from documind.main import create_app


def test_openapi_documents_paths_exist() -> None:
    app = create_app()
    schema = app.openapi()

    assert "/api/v1/documents" in schema["paths"]
    assert "/api/v1/documents/{document_id}" in schema["paths"]
    assert "/api/v1/documents/{document_id}/status" in schema["paths"]


def test_documents_require_authentication() -> None:
    app = create_app()

    async def override_db_session():
        yield object()

    app.dependency_overrides[get_db_session] = override_db_session
    client = TestClient(app)

    response = client.get(
        "/api/v1/documents",
        params={"workspace_id": "00000000-0000-0000-0000-000000000001"},
    )

    assert response.status_code == 401
