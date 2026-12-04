import hmac

from fastapi import Request
from fastapi.responses import JSONResponse

from app.core.crypto import csrf_token
from app.core.errors import error_body, store_unavailable_response
from app.core.session import read_session
from app.core.store import StoreUnavailable

SAFE_METHODS = {"GET", "HEAD", "OPTIONS"}
EXEMPT_PATHS = {"/api/auth/login"}
# El CMS tiene acciones que escriben por GET: las pasarelas exigen el token en todo método.
ALWAYS_PROTECTED_PREFIXES = ("/api/cms/", "/api/rest/", "/api/gw/")


def _eq(a: str, b: str) -> bool:
    return hmac.compare_digest(a.encode(), b.encode())


async def csrf_middleware(request: Request, call_next):
    settings = request.app.state.settings
    path = request.url.path
    unsafe = request.method not in SAFE_METHODS and path not in EXEMPT_PATHS
    # Sin cookie de sesión no hay nada que proteger: el router responde 401.
    gateway = (
        request.method != "OPTIONS"
        and path.startswith(ALWAYS_PROTECTED_PREFIXES)
        and settings.session_cookie in request.cookies
    )
    if unsafe or gateway:
        cookie = request.cookies.get(settings.csrf_cookie, "")
        header = request.headers.get("x-csrf-token", "")
        valid = bool(cookie) and _eq(cookie, header)
        try:
            session = await read_session(request) if valid else None
        except StoreUnavailable:
            return store_unavailable_response()
        if session is not None:
            valid = any(_eq(header, csrf_token(s, session.sid)) for s in settings.secrets)
        if not valid:
            return JSONResponse(
                error_body("csrf", "Token CSRF ausente o inválido."), status_code=403
            )
    return await call_next(request)
