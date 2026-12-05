import json
import logging
import secrets
import time
from typing import Annotated, Any

from fastapi import APIRouter, Depends, Request, Response
from pydantic import BaseModel, Field, StringConstraints

from app.core.clientip import client_ip
from app.core.cms_client import CmsClient, check_result, extract_jsessionid
from app.core.crypto import cms_decrypt, csrf_token
from app.core.errors import AppError
from app.core.session import (
    Session,
    clear_session_cookies,
    get_session,
    read_session,
    revoke,
    set_session_cookies,
)
from app.core.store import StoreUnavailable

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
    ip = client_ip(request)
    await state.limiter.reserve(ip, body.account)

    auth = await cms.call_json(
        "POST", "StandardApiAction_login",
        data=[("account", body.account), ("password", body.password)],
    )
    result = auth.get("result") if isinstance(auth, dict) else None
    if result != 0:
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

    await state.limiter.reset(ip, body.account)
    now = int(time.time())
    exp = now + state.settings.session_ttl_seconds
    session = Session(
        sid=secrets.token_urlsafe(16), account=body.account, jsession=jsession, cookie=cookie,
        exp=exp, idle_exp=min(now + state.settings.session_idle_seconds, exp),
    )
    csrf = csrf_token(state.settings.session_secret, session.sid)
    set_session_cookies(response, state.settings, state.fernet, session, csrf)
    log.info("login ok account=%s", body.account)
    return {"account": body.account, "csrfToken": csrf, "csrfCookie": state.settings.csrf_cookie}


@router.post("/logout", status_code=204)
async def logout(request: Request) -> Response:
    state = request.app.state
    session = await read_session(request)
    if session:
        # Sin logout upstream: el jsession es compartido por cuenta y tumbaría a otros clientes.
        await revoke(state, session)
    response = Response(status_code=204)
    clear_session_cookies(response, state.settings)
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
    key = f"me:{session.sid}"
    try:
        cached = await state.store.get(key)
    except StoreUnavailable:
        cached = None
    if cached:
        return json.loads(cached)
    payload = await _build_me(state.cms, session)
    try:
        await state.store.set(key, json.dumps(payload), state.settings.me_cache_ttl_seconds)
    except StoreUnavailable:
        pass
    return payload
