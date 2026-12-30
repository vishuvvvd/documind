# DocuMind

DocuMind is a full-stack document ingestion and AI-assisted chat platform.

## Repository layout

- `frontend/` - independent Next.js application
- `backend/` - independent Python application managed with `uv`
- `infrastructure/` - Docker, databases, proxy, monitoring, and deployment resources
- `docs/` - architecture, API, database, AI, security, and deployment documentation
- `.github/workflows/` - CI, security, and release automation

## Backend setup

```bash
cd backend
uv python install 3.12
uv sync --all-extras --dev
uv run uvicorn documind.main:app --reload
```

## Quality checks

```bash
cd backend
uv run ruff check .
uv run ruff format --check .
uv run pyright
uv run pytest
```

