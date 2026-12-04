import json
import re
from typing import Any
from urllib.parse import parse_qsl

from fastapi import APIRouter, Depends, Request, Response
from fastapi.responses import JSONResponse, StreamingResponse
from starlette.background import BackgroundTask

from app.core.cms_client import CmsClient, check_result
from app.core.crypto import cms_decrypt
from app.core.errors import AppError
from app.core.session import Session, get_session

router = APIRouter(prefix="/cms")
SessionDep = Depends(get_session)

ACTION_RE = re.compile(r"[A-Za-z]+Action_[A-Za-z0-9_]+")
PASSTHROUGH_HEADERS = ("content-type", "content-disposition")


async def _read_body(request: Request, limit: int) -> bytes:
    declared = request.headers.get("content-length")
    if declared and declared.isdigit() and int(declared) > limit:
        raise AppError(413, "payload_too_large", "Cuerpo demasiado grande.")
    buf = bytearray()
    async for chunk in request.stream():
        buf += chunk
        if len(buf) > limit:
            raise AppError(413, "payload_too_large", "Cuerpo demasiado grande.")
    return bytes(buf)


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
    cms: CmsClient = request.app.state.cms
    params = [(k, v) for k, v in request.query_params.multi_items() if not _is_jsession(k)]
    data = json_body = None
    if request.method == "POST":
        body = await _read_body(request, request.app.state.settings.max_request_body_bytes)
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
        headers = {h: upstream.headers[h] for h in PASSTHROUGH_HEADERS if h in upstream.headers}
        return StreamingResponse(
            upstream.aiter_raw(), headers=headers, background=BackgroundTask(upstream.aclose)
        )

    raw = await cms.read_bytes(upstream)
    try:
        payload = json.loads(raw)
    except ValueError:
        if "json" in ctype:
            raise AppError(
                502, "upstream_invalid_response", "Respuesta inválida del CMS."
            ) from None
        return Response(raw, media_type=ctype or None)
    check_result(payload)
    if isinstance(payload, dict):
        _decrypt_fields(payload)
    return JSONResponse(payload)
