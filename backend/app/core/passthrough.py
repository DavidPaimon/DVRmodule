import json
from typing import Any
from urllib.parse import parse_qsl

import httpx
from fastapi import Request, Response
from fastapi.responses import JSONResponse, StreamingResponse
from starlette.background import BackgroundTask

from app.core.bodyenc import encode_json_body, parse_encoding
from app.core.cms_client import CmsClient, check_result
from app.core.crypto import cms_decrypt
from app.core.errors import AppError
from app.core.uploads import is_multipart, read_upload

CSP = "default-src 'none'; sandbox"
ACTIVE_CONTENT = ("html", "svg", "xml")


def safe_file_headers(ctype: str, disposition: str | None) -> dict[str, str]:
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


def decrypt_fields(data: dict[str, Any]) -> None:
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

Params = list[tuple[str, str]]


async def read_client_request(request: Request) -> tuple[Params, Params | None, Any]:
    """Query y cuerpo del cliente (form o JSON) sin el `jsession` que él pudiera aportar."""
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
    return params, data, json_body


async def read_gateway_request(request: Request) -> dict[str, Any]:
    """Argumentos de `CmsClient.send*` para `/api/cms` y `/api/rest`.

    Multipart se valida y reenvía como archivos; el JSON del cliente se codifica según
    `X-Body-Encoding` (form|json|json-field) o `DEFAULT_BODY_ENCODING`.
    """
    mode = parse_encoding(
        request.headers.get("x-body-encoding"), request.app.state.settings.default_body_encoding
    )
    if request.method == "POST" and is_multipart(request):
        params = [(k, v) for k, v in request.query_params.multi_items() if not _is_jsession(k)]
        data, files = await read_upload(request, request.app.state.settings)
        return {"params": params, "data": data, "files": files}
    params, data, json_body = await read_client_request(request)
    if json_body is not None:
        data, json_body = encode_json_body(json_body, mode)
    return {"params": params, "data": data, "json_body": json_body}


async def relay_response(cms: CmsClient, upstream: httpx.Response) -> Response:
    ctype = upstream.headers.get("content-type", "").lower()
    disposition = upstream.headers.get("content-disposition")
    jsonish = "json" in ctype or (ctype.startswith("text/") and not disposition)
    if not jsonish:
        return StreamingResponse(
            upstream.aiter_raw(),
            headers=safe_file_headers(upstream.headers.get("content-type", ""), disposition),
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
        return Response(raw, headers=safe_file_headers(ctype, disposition))
    check_result(payload)
    if isinstance(payload, dict):
        decrypt_fields(payload)
    return JSONResponse(payload)
