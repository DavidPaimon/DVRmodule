import asyncio

import httpx
from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse, Response

from app.core.errors import error_body
from app.core.metrics import CONTENT_TYPE
from app.core.store import StoreUnavailable

router = APIRouter()
metrics_router = APIRouter()


@router.get("/health")
async def health() -> dict[str, str]:
    return {"status": "ok"}


async def _cms_ok(request: Request) -> bool:
    state = request.app.state
    try:
        await state.cms.http.get(
            state.cms.base, timeout=httpx.Timeout(state.settings.ready_timeout_seconds)
        )
    except httpx.HTTPError:
        return False
    return True


async def _store_ok(request: Request) -> bool:
    try:
        await asyncio.wait_for(
            request.app.state.store.ping(), request.app.state.settings.ready_timeout_seconds
        )
    except (StoreUnavailable, TimeoutError):
        return False
    return True


@router.get("/ready")
async def ready(request: Request) -> JSONResponse:
    cms, store = await asyncio.gather(_cms_ok(request), _store_ok(request))
    checks = {"cms": "ok" if cms else "down", "store": "ok" if store else "down"}
    if cms and store:
        return JSONResponse({"status": "ready", **checks})
    return JSONResponse(error_body("not_ready", "Dependencias no disponibles.", **checks), 503)


@metrics_router.get("/metrics")
async def metrics(request: Request) -> Response:
    return Response(request.app.state.metrics.render(), media_type=CONTENT_TYPE)
