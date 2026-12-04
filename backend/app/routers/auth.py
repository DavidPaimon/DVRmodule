import hashlib
import json
import logging
import secrets
import time
from typing import Annotated, Any

from fastapi import APIRouter, Depends, Request, Response
from pydantic import BaseModel, Field, StringConstraints

from app.core.cms_client import CmsClient, check_result, extract_jsessionid
from app.core.crypto import cms_decrypt
from app.core.errors import AppError
from app.core.session import (
    Session,
    clear_session_cookies,
    get_session,
    set_session_cookies,
)

router = APIRouter(prefix="/auth")
SessionDep = Depends(get_session)
log = logging.getLogger("dvr.auth")

Account = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=64)]


class LoginIn(BaseModel):
    account: Account
    password: str = Field(min_length=1, max_length=128)


@router.post("/login")
async def login(body: LoginIn, request: Request, response: Response) -> dict[str, str]:
    state = request.app.state
    cms: CmsClient = state.cms
    key = f"{request.client.host if request.client else '-'}|{body.account.lower()}"
    state.limiter.check(key)

    auth = await cms.call_json(
        "POST", "StandardApiAction_login",
        data=[("account", body.account), ("password", body.password)],
    )
    result = auth.get("result") if isinstance(auth, dict) else None
    if result != 0:
        state.limiter.fail(key)
        raise AppError(401, "invalid_credentials", "Cuenta o contraseña incorrectas.")
    jsession = auth.get("jsession")
    if not isinstance(jsession, str) or not jsession:
        raise AppError(502, "upstream_invalid_response", "Respuesta inválida del CMS.")

    upstream = await cms.send(
        "GET", "StandardLoginAction_sessionLogin", params=[("userSession", jsession)]
    )
    await upstream.aclose()
    cookie = extract_jsessionid(upstream)
    if not cookie:
        raise AppError(502, "upstream_invalid_response", "Respuesta inválida del CMS.")

    state.limiter.reset(key)
    exp = int(time.time()) + state.settings.session_ttl_seconds
    session = Session(account=body.account, jsession=jsession, cookie=cookie, exp=exp)
    csrf = secrets.token_urlsafe(32)
    set_session_cookies(response, state.settings, state.fernet, session, csrf)
    log.info("login ok account=%s", body.account)
    return {"account": body.account, "csrfToken": csrf}


@router.post("/logout", status_code=204)
async def logout(request: Request) -> Response:
    response = Response(status_code=204)
    clear_session_cookies(response, request.app.state.settings)
    return response


def _parse_privileges(raw: Any) -> list[int]:
    if not isinstance(raw, str):
        return []
    return [int(p) for p in raw.split(",") if p.strip().isdigit()]


def _parse_pages(raw: Any) -> list[Any]:
    if isinstance(raw, list):
        return raw
    if not isinstance(raw, str) or not raw.strip():
        return []
    try:
        pages = json.loads(cms_decrypt(raw.strip()))
    except ValueError:
        raise AppError(
            502, "upstream_invalid_response", "Menú inválido recibido del CMS."
        ) from None
    return pages if isinstance(pages, list) else []


async def _build_me(cms: CmsClient, session: Session) -> dict[str, Any]:
    nav = await cms.call_json(
        "GET", "StandardLoginAction_getNavPage", session=session,
        params=[("clientLogin", "0"), ("vType", "V7")],
    )
    check_result(nav)
    if not isinstance(nav, dict):
        raise AppError(502, "upstream_invalid_response", "Respuesta inválida del CMS.")
    flags = {
        k: v for k, v in nav.items()
        if k not in ("privilege", "pages", "result")
        and (v is None or isinstance(v, str | int | float | bool))
    }
    server_version = None
    try:
        info = await cms.call_json("GET", "StandardLoginAction_information", session=session)
        if isinstance(info, dict):
            server_version = info.get("ServerVersion")
    except AppError as exc:
        if exc.status == 401:
            raise
        log.warning("serverVersion no disponible: %s", exc.code)
    return {
        "account": session.account,
        "privileges": _parse_privileges(nav.get("privilege")),
        "menu": _parse_pages(nav.get("pages")),
        "flags": flags,
        "serverVersion": server_version,
    }


@router.get("/me")
async def me(request: Request, session: Session = SessionDep) -> dict[str, Any]:
    state = request.app.state
    ident = f"{session.account}|{session.jsession}|{session.cookie}"
    key = hashlib.sha256(ident.encode()).hexdigest()
    now = time.monotonic()
    hit = state.me_cache.get(key)
    if hit and hit[0] > now:
        return hit[1]
    payload = await _build_me(state.cms, session)
    for k in [k for k, v in state.me_cache.items() if v[0] <= now]:
        del state.me_cache[k]
    state.me_cache[key] = (now + state.settings.me_cache_ttl_seconds, payload)
    return payload
