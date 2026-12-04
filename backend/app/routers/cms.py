import json
from typing import Any
from urllib.parse import parse_qsl

from fastapi import APIRouter, Depends, Request, Response
from fastapi.responses import JSONResponse, StreamingResponse
from starlette.background import BackgroundTask

from app.config import ACTION_RE
from app.core.cms_client import CmsClient, check_result
from app.core.crypto import cms_decrypt
from app.core.errors import AppError
from app.core.session import Session, get_session

router = APIRouter(prefix="/cms")
SessionDep = Depends(get_session)

CSP = "default-src 'none'; sandbox"
ACTIVE_CONTENT = ("html", "svg", "xml")


def _safe_file_headers(ctype: str, disposition: str | None) -> dict[str, str]:
    """Evita que el navegador ejecute contenido activo servido desde nuestro origen."""
    headers = {"Content-Security-Policy": CSP, "X-Content-Type-Options": "nosniff"}
    base = ctype.split(";")[0].strip().lower()
    if ctype:
        headers["Content-Type"] = ctype
    if disposition:
        headers["Content-Disposition"] = disposition
    if any(kind in base for kind in ACTIVE_CONTENT):
        if base == "text/html":
            headers["Content-Type"] = "text/plain" + ctype[len(base):]
        if not (disposition or "").lower().startswith("attachment"):
            headers["Content-Disposition"] = "attachment"
    return headers


def _is_jsession(name: str) -> bool:
    return name.lower() == "jsession"


def _decrypt_fields(data: dict[str, Any]) -> None:
    if data.get("encry") != 1:
        return
    for field in ("data", "infos"):
        value = data.get(field)
        if isinstance(value, str) and value:
            try:
                plain = cms_decrypt(value)
            except ValueError:
                raise AppError(
                    502, "upstream_invalid_response", "Respuesta cifrada inválida del CMS."
                ) from None
            try:
                data[field] = json.loads(plain)
            except ValueError:
                data[field] = plain
    data["encry"] = 0


@router.api_route("/{action}", methods=["GET", "POST"])
async def gateway(
    action: str, request: Request, session: Session = SessionDep
) -> Response:
    if not ACTION_RE.fullmatch(action):
        raise AppError(400, "invalid_action", "Acción no permitida.")
    if action not in request.app.state.allowed_actions:
        raise AppError(403, "action_not_allowed", "Acción no permitida.")
    cms: CmsClient = request.app.state.cms
    params = [(k, v) for k, v in request.query_params.multi_items() if not _is_jsession(k)]
    data = json_body = None
    if request.method == "POST":
        body = await request.body()
        ctype = request.headers.get("content-type", "").split(";")[0].strip().lower()
        if body and ctype == "application/x-www-form-urlencoded":
            pairs = parse_qsl(body.decode("utf-8", "replace"), keep_blank_values=True)
            data = [(k, v) for k, v in pairs if not _is_jsession(k)]
        elif body and ctype == "application/json":
            try:
                json_body = json.loads(body)
            except ValueError:
                raise AppError(400, "invalid_body", "JSON inválido.") from None
            if isinstance(json_body, dict):
                json_body = {k: v for k, v in json_body.items() if not _is_jsession(k)}
        elif body:
            raise AppError(415, "unsupported_media_type", "Solo form o JSON.")

    upstream = await cms.send(
        request.method, action, session=session, params=params, data=data, json_body=json_body
    )
    ctype = upstream.headers.get("content-type", "").lower()
    disposition = upstream.headers.get("content-disposition")
    jsonish = "json" in ctype or (ctype.startswith("text/") and not disposition)
    if not jsonish:
        return StreamingResponse(
            upstream.aiter_raw(),
            headers=_safe_file_headers(
                upstream.headers.get("content-type", ""), disposition
            ),
            background=BackgroundTask(upstream.aclose),
        )

    raw = await cms.read_bytes(upstream)
    try:
        payload = json.loads(raw)
    except ValueError:
        if "json" in ctype:
            raise AppError(
                502, "upstream_invalid_response", "Respuesta inválida del CMS."
            ) from None
        return Response(raw, headers=_safe_file_headers(ctype, disposition))
    check_result(payload)
    if isinstance(payload, dict):
        _decrypt_fields(payload)
    return JSONResponse(payload)
