import logging
import re
import time
from typing import Any

from fastapi import APIRouter, Depends, Request, Response

from app.core.cms_client import CmsClient
from app.core.errors import AppError
from app.core.gateway import NUMBER_RE, TARGETS, resolve_base_url
from app.core.passthrough import read_client_request, relay_response
from app.core.session import Session, get_session

router = APIRouter(prefix="/gw")
SessionDep = Depends(get_session)
audit = logging.getLogger("dvr.audit")
DEVIDNO_RE = re.compile(r"[A-Za-z0-9_-]{1,32}")


def _dev_idno(params: list[tuple[str, str]], data: Any, json_body: Any) -> str | None:
    pairs = [*params, *(data or [])]
    if isinstance(json_body, dict):
        pairs += [(k, v) for k, v in json_body.items() if isinstance(v, str | int)]
    for key, value in pairs:
        if key.lower() == "devidno" and DEVIDNO_RE.fullmatch(str(value)):
            return str(value)
    return None


@router.api_route("/{target}/{group}/{code}", methods=["GET", "POST"])
async def command(
    target: str, group: str, code: str, request: Request, session: Session = SessionDep
) -> Response:
    if target not in TARGETS or not NUMBER_RE.fullmatch(group) or not NUMBER_RE.fullmatch(code):
        raise AppError(400, "invalid_command", "Comando no permitido.")
    group, code = str(int(group)), str(int(code))
    if f"{target}/{group}/{code}" not in request.app.state.allowed_gw:
        raise AppError(403, "command_not_allowed", "Comando no permitido.")
    params, data, json_body = await read_client_request(request)
    cms: CmsClient = request.app.state.cms
    started = time.monotonic()
    result = "ok"
    try:
        base = await resolve_base_url(request, session, target)
        upstream = await cms.send_url(
            request.method, f"{base}/{group}/{code}", label=f"gw/{target}/{group}/{code}",
            upstream=f"gw_{target}", session=session, send_cookie=False,
            params=params, data=data, json_body=json_body,
            json_content_type=request.app.state.settings.cms_gw_body_content_type,
        )
        return await relay_response(cms, upstream)
    except AppError as exc:
        result = exc.code
        if "cmsResult" in exc.extra:
            result = f"{exc.code}:{exc.extra['cmsResult']}"
        raise
    finally:
        audit.info("gw command", extra={
            "account": session.account, "target": target, "group": int(group),
            "code": int(code), "dev_idno": _dev_idno(params, data, json_body),
            "result": result, "duration_ms": round((time.monotonic() - started) * 1000),
        })
