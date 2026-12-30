"""Contract tests for public OpenAPI route shape."""

from documind.main import create_app


def test_core_public_contract_routes_exist() -> None:
    schema = create_app().openapi()
    paths = schema["paths"]

    for route in (
        "/api/v1/auth/register",
        "/api/v1/auth/login",
        "/api/v1/auth/logout",
        "/api/v1/users/me",
        "/api/v1/workspaces",
        "/api/v1/documents",
        "/api/v1/chat/completions",
        "/api/v1/chat/stream",
        "/api/v1/conversations",
    ):
        assert route in paths


def test_sse_route_declares_stream_content() -> None:
    schema = create_app().openapi()
    operation = schema["paths"]["/api/v1/chat/stream"]["post"]

    assert "responses" in operation
    assert "requestBody" in operation
