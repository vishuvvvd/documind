# ADR-002: Backend architecture

- **Status:** Inferred from implementation; no formal decision record found.
- **Date:** Not established.

## Context and problem

The API needs to keep HTTP parsing, business rules, persistence, AI providers,
and infrastructure replaceable and understandable.

## Decision observed

The backend groups HTTP handlers in `api/`, feature services/schemas in
`modules/`, persistence-neutral entities and protocols in `domain/`, and
SQLAlchemy, storage, and Qdrant adapters in `infrastructure/`. AI extraction,
embedding, LLM, and RAG components live under `ai/`.

## Alternatives considered

- Put all logic inside route handlers.
- Organize only by technical layer.
- Use a different service framework or a larger application framework.

These alternatives are not documented historical choices.

## Reasons and trade-offs

Focused modules make business behavior easier to test and let provider/storage
adapters implement shared contracts. The separation introduces more files and
requires explicit wiring at endpoint boundaries.

## Consequences

- API handlers should remain transport-focused.
- Repository protocols under `domain/` are the persistence boundary.
- Endpoints currently assemble some adapter instances directly; this is an
  observed pattern, not a claim that every dependency is container-managed.

## Relevant source

- `backend/src/documind/api/v1/router.py`
- `backend/src/documind/modules/documents/service.py`
- `backend/src/documind/domain/repositories.py`
- `backend/src/documind/infrastructure/repositories/sqlalchemy.py`
- `backend/src/documind/ai/`
