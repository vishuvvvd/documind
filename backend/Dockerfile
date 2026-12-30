# syntax=docker/dockerfile:1
FROM python:3.14-slim AS runtime

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    UV_LINK_MODE=copy

COPY --from=ghcr.io/astral-sh/uv:0.9.18 /uv /usr/local/bin/uv

WORKDIR /app
RUN addgroup --system documind && adduser --system --ingroup documind documind

COPY pyproject.toml uv.lock README.md ./
COPY src ./src
COPY alembic.ini ./
COPY alembic ./alembic

RUN uv sync --locked --no-dev --no-editable

ENV UV_CACHE_DIR=/tmp/uv-cache

USER documind
EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD ["/app/.venv/bin/python", "-c", "import httpx; r=httpx.get('http://127.0.0.1:8000/api/v1/ready', timeout=3); raise SystemExit(0 if r.status_code==200 else 1)"]

CMD ["uv", "run", "--no-sync", "uvicorn", "documind.main:app", "--host", "0.0.0.0", "--port", "8000", "--proxy-headers", "--forwarded-allow-ips", "*"]
