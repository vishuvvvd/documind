from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse

from documind.infrastructure.database.health import check_database_connectivity

router = APIRouter()


@router.get("/health")
async def health() -> dict[str, str]:
    return {"status": "ok"}


@router.get("/ready", response_model=None)
async def readiness(request: Request) -> dict[str, str] | JSONResponse:
    database = getattr(request.app.state, "database", None)
    if database is not None:
        try:
            connected = await check_database_connectivity(database.session_factory)
        except Exception:
            return JSONResponse(
                status_code=503,
                content={"status": "not_ready", "reason": "database_unavailable"},
            )
        if not connected:
            return JSONResponse(
                status_code=503,
                content={"status": "not_ready", "reason": "database_unavailable"},
            )
    return {"status": "ready"}
