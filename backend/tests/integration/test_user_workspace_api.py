"""Integration tests for user and workspace API routing."""

from uuid import uuid4

from fastapi.testclient import TestClient

from documind.api.dependencies.auth import get_current_user
from documind.infrastructure.database.models.user import User
from documind.infrastructure.database.session import get_db_session
from documind.main import create_app


def test_openapi_documents_management_endpoints() -> None:
    app = create_app()
    schema = app.openapi()

    assert "/api/v1/users/me" in schema["paths"]
    assert "/api/v1/workspaces" in schema["paths"]
    assert "/api/v1/workspaces/{workspace_id}" in schema["paths"]
    assert "/api/v1/workspaces/{workspace_id}/members" in schema["paths"]


def test_users_me_requires_authentication() -> None:
    app = create_app()

    async def override_db_session():
        yield object()

    app.dependency_overrides[get_db_session] = override_db_session
    client = TestClient(app)

    response = client.get("/api/v1/users/me")

    assert response.status_code == 401


def test_users_me_returns_current_user_with_override() -> None:
    app = create_app()
    user = User(
        id=uuid4(),
        email="ada@example.com",
        display_name="Ada",
        is_active=True,
    )

    async def override_current_user() -> User:
        return user

    app.dependency_overrides[get_current_user] = override_current_user
    client = TestClient(app)
    response = client.get("/api/v1/users/me")

    assert response.status_code == 200
    assert response.json()["email"] == "ada@example.com"
