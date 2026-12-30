# GitHub Copilot Instructions – DocuMind AI Backend

## Project identity
Build DocuMind AI, an enterprise-grade document intelligence and Retrieval-Augmented Generation (RAG) platform.

The backend is an independently managed Python application. The frontend is a separate Next.js application and communicates with this backend through REST APIs and streaming endpoints.

## Technology stack
- Python 3.14.x
- uv for dependency and environment management
- FastAPI for REST APIs
- Pydantic v2 for validation and serialization
- pydantic-settings for application configuration
- python-dotenv for local environment files
- SQLAlchemy 2.x async ORM
- PostgreSQL with asyncpg
- Alembic for migrations
- Qdrant for vector storage
- Redis for caching and background-job infrastructure when introduced
- pytest and pytest-asyncio
- Ruff for linting and formatting
- mypy for static type checking
- Docker for containerization

## Architecture principles
1. Use modular monolith architecture.
2. Follow separation of concerns and dependency inversion.
3. Keep API endpoints thin.
4. Keep business logic outside API endpoints.
5. Use repositories for persistence operations.
6. Use dependency injection.
7. Separate domain logic from infrastructure adapters.
8. Keep AI orchestration separate from business modules.
9. Implement provider abstractions for LLM, embeddings, vector databases and file storage.
10. Use async operations where supported and beneficial.

## Python standards
- Use Python type hints everywhere.
- Use modern Python syntax.
- Avoid Any unless technically necessary and documented.
- Avoid global mutable state.
- Avoid circular imports.
- Use meaningful class, method and variable names.
- Use structured logging.
- Handle exceptions explicitly.
- Use context managers for resource management.
- Keep functions focused and testable.

## FastAPI standards
- Use versioned APIs under /api/v1.
- Use Pydantic request and response schemas.
- Never expose database ORM objects directly.
- Use appropriate HTTP status codes.
- Use centralized exception handling.
- Validate all external inputs.
- Implement pagination for collection endpoints.
- Implement authentication and authorization before exposing protected resources.

## Security standards
- Never hardcode credentials.
- Never commit .env files.
- Never expose provider API keys to frontend clients.
- Enforce document ownership and tenant-level authorization.
- Validate uploaded file type, size and content.
- Protect against path traversal and malicious uploads.
- Do not log passwords, tokens, secrets or document contents.
- Treat retrieved documents as untrusted input to LLMs.

## Testing standards
- Write tests for every meaningful feature.
- Use unit tests for business logic.
- Use integration tests for database and external adapters.
- Use dependency overrides for FastAPI tests.
- Mock external LLM calls in normal automated tests.
- Add dedicated RAG evaluation tests.
- Maintain meaningful test coverage.

## Development workflow
For every task:
1. Inspect existing code before making changes.
2. Explain the implementation plan.
3. Identify files to create or modify.
4. Implement only the requested stage.
5. Add tests.
6. Run Ruff, mypy and pytest.
7. Fix all relevant failures.
8. Explain architecture decisions and trade-offs.
9. Update documentation where appropriate.

Never rewrite unrelated files.
Never generate the entire application at once.
Never introduce unnecessary libraries or abstractions.
Never silently change architectural decisions.
Do not claim a feature is complete unless it has been tested.

Prioritize maintainability, security, correctness and production readiness over unnecessary complexity.