
#!/usr/bin/env bash

set -uo pipefail

PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$PROJECT_ROOT"

PASS=0
FAIL=0
WARN=0

GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[0;33m'
NC='\033[0m'

pass() {
    echo -e "${GREEN}[PASS]${NC} $1"
    ((PASS+=1))
}

fail() {
    echo -e "${RED}[FAIL]${NC} $1"
    ((FAIL+=1))
}

warn() {
    echo -e "${YELLOW}[WARN]${NC} $1"
    ((WARN+=1))
}

section() {
    echo
    echo "========================================"
    echo "$1"
    echo "========================================"
}

check_command() {
    if command -v "$1" >/dev/null 2>&1; then
        pass "$1 installed"
    else
        fail "$1 not installed"
    fi
}

section "1. Operating System and Tools"

if [[ "$(uname -s)" == "Darwin" ]]; then
    pass "macOS detected"
else
    warn "This guide expects macOS"
fi

check_command brew
check_command uv
check_command python3
check_command curl
check_command psql
check_command redis-cli
check_command docker

section "2. Project Configuration"

if [[ -f pyproject.toml ]]; then
    pass "pyproject.toml found"
else
    fail "pyproject.toml missing"
fi

if [[ -f uv.lock ]]; then
    pass "uv.lock found"
else
    fail "uv.lock missing"
fi

if [[ -f .env ]]; then
    pass ".env exists"
else
    fail ".env missing"
fi

if [[ -f .env.example ]]; then
    pass ".env.example exists"
else
    warn ".env.example missing"
fi

section "3. Python Environment"

if command -v uv >/dev/null 2>&1; then

    PYTHON_VERSION="$(uv run --no-sync python --version 2>/dev/null || true)"

    if [[ "$PYTHON_VERSION" == "Python 3.14"* ]]; then
        pass "Python 3.14 detected: $PYTHON_VERSION"
    else
        fail "Expected Python 3.14, got: ${PYTHON_VERSION:-unavailable}"
    fi

    if uv sync --locked --offline >/dev/null 2>&1; then
        pass "Project dependencies installed and lockfile consistent"
    else
        warn "Offline dependency verification failed; try uv sync --locked"
    fi

    if uv run --no-sync python -c \
        "import documind; print(documind.__version__)" \
        >/tmp/documind-version.txt 2>/dev/null; then

        pass "DocuMind package imports successfully"
        echo "Version: $(cat /tmp/documind-version.txt)"

    else
        fail "DocuMind package import failed"
    fi
fi

section "4. Environment Variables"

if [[ -f .env ]]; then

    if grep -Eq '^JWT_SIGNING_KEY=.{32,}$' .env; then
        pass "JWT_SIGNING_KEY configured"
    else
        fail "JWT_SIGNING_KEY missing or too short"
    fi

    if grep -q '^DATABASE_URL=postgresql+asyncpg://' .env; then
        pass "DATABASE_URL configured"
    else
        fail "DATABASE_URL missing or invalid format"
    fi

    if grep -q '^QDRANT_URL=' .env; then
        pass "QDRANT_URL configured"
    else
        fail "QDRANT_URL missing"
    fi

    if grep -q '^QDRANT_COLLECTION=' .env; then
        pass "QDRANT_COLLECTION configured"
    else
        fail "QDRANT_COLLECTION missing"
    fi

    if grep -q '^DOCUMENT_PROCESSING_MODE=' .env; then
        pass "DOCUMENT_PROCESSING_MODE configured"
    else
        fail "DOCUMENT_PROCESSING_MODE missing"
    fi

    if grep -q '^OPENAI_API_KEY=.' .env ||
       grep -q '^GOOGLE_API_KEY=.' .env; then
        pass "At least one provider API key configured"
    else
        warn "No provider API key found; embedding/chat cannot be fully tested"
    fi
fi

section "5. PostgreSQL"

if command -v pg_isready >/dev/null 2>&1 &&
   pg_isready -h localhost -p 5432 >/dev/null 2>&1; then

    pass "PostgreSQL is accepting connections"

else
    fail "PostgreSQL is not accepting connections"
fi

if [[ -f .env ]] && command -v uv >/dev/null 2>&1; then

    if uv run --no-sync python - <<'PY' >/dev/null 2>&1
import asyncio
from dotenv import load_dotenv
from sqlalchemy.engine import make_url
from sqlalchemy.ext.asyncio import create_async_engine
import os

load_dotenv(".env")

async def main():
    database_url = os.getenv("DATABASE_URL")

    if not database_url:
        raise RuntimeError("DATABASE_URL is missing")

    url = make_url(database_url)

    if url.drivername != "postgresql+asyncpg":
        raise RuntimeError("Expected postgresql+asyncpg DATABASE_URL")

    engine = create_async_engine(
        url,
        connect_args={"timeout": 5},
    )

    try:
        async with engine.connect() as conn:
            result = await conn.exec_driver_sql(
                "SELECT current_database(), current_user"
            )
            row = result.fetchone()

            if row is None:
                raise RuntimeError("Database returned no result")

    finally:
        await engine.dispose()

asyncio.run(main())
PY
    then
        pass "PostgreSQL application credentials work"
    else
        fail "PostgreSQL application credentials failed"
    fi
fi

section "6. Redis"

if command -v redis-cli >/dev/null 2>&1; then

    REDIS_RESPONSE="$(redis-cli -h localhost -p 6379 ping 2>/dev/null || true)"

    if [[ "$REDIS_RESPONSE" == "PONG" ]]; then
        pass "Redis is responding"
    else
        fail "Redis is not responding"
    fi
fi

section "7. Qdrant"

QDRANT_URL="http://localhost:6333"

if [[ -f .env ]]; then

    CONFIGURED_QDRANT="$(grep '^QDRANT_URL=' .env | head -n 1 | cut -d= -f2-)"

    if [[ -n "$CONFIGURED_QDRANT" ]]; then
        QDRANT_URL="$CONFIGURED_QDRANT"
    fi
fi

if curl -fsS --max-time 5 "$QDRANT_URL/healthz" >/dev/null 2>&1; then
    pass "Qdrant health endpoint responding"
else
    fail "Qdrant is not responding at $QDRANT_URL"
fi

section "8. Database Migrations"

if uv run --no-sync alembic current >/dev/null 2>&1; then
    pass "Alembic can connect and read migration state"
else
    fail "Alembic current failed"
fi

if uv run --no-sync alembic check >/dev/null 2>&1; then
    pass "Alembic schema check passed"
else
    fail "Alembic schema check failed"
fi

section "9. Python Quality Checks"

if uv run --no-sync ruff check .; then
    pass "Ruff checks passed"
else
    fail "Ruff checks failed"
fi

if uv run --no-sync mypy src; then
    pass "MyPy checks passed"
else
    fail "MyPy checks failed"
fi

if uv run --no-sync pytest -q; then
    pass "Pytest passed"
else
    fail "Pytest failed"
fi

if uv run --no-sync pip-audit; then
    pass "Dependency security audit passed"
else
    warn "Dependency security audit failed or unavailable"
fi

section "10. FastAPI Application Import"

if uv run --no-sync python -c \
    "from documind.main import app; print('FastAPI application loaded')" \
    >/dev/null 2>&1; then

    pass "FastAPI application imports successfully"

else
    fail "FastAPI application import failed"
fi

section "11. Running API Checks"

if curl -fsS --max-time 5 \
    http://127.0.0.1:8000/api/v1/health >/dev/null 2>&1; then

    pass "API health endpoint responding"

else
    warn "API is not running or health endpoint unavailable"
fi

if curl -fsS --max-time 5 \
    http://127.0.0.1:8000/api/v1/ready >/dev/null 2>&1; then

    pass "API readiness endpoint responding"

else
    warn "API readiness endpoint unavailable"
fi

section "12. Final Verification Summary"

echo -e "${GREEN}PASSED: $PASS${NC}"
echo -e "${RED}FAILED: $FAIL${NC}"
echo -e "${YELLOW}WARNINGS: $WARN${NC}"

echo

if [[ "$FAIL" -eq 0 ]]; then

    echo -e "${GREEN}Environment verification completed without failures.${NC}"
    exit 0

else

    echo -e "${RED}Environment verification found problems. Review the failures above.${NC}"
    exit 1

fi
