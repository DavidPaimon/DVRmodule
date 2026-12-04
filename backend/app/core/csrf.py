import hmac

from fastapi import Request
from fastapi.responses import JSONResponse

from app.core.errors import error_body
from app.core.session import CSRF_COOKIE, SESSION_COOKIE

SAFE_METHODS = {"GET", "HEAD", "OPTIONS"}
EXEMPT_PATHS = {"/api/auth/login"}
# El CMS tiene acciones que escriben por GET: la pasarela exige el token en todo método.
ALWAYS_PROTECTED_PREFIX = "/api/cms/"


async def csrf_middleware(request: Request, call_next):
    path = request.url.path
    unsafe = request.method not in SAFE_METHODS and path not in EXEMPT_PATHS
    # Sin cookie de sesión no hay nada que proteger: el router responde 401.
    gateway = (
        request.method != "OPTIONS"
        and path.startswith(ALWAYS_PROTECTED_PREFIX)
        and SESSION_COOKIE in request.cookies
    )
    if unsafe or gateway:
        cookie = request.cookies.get(CSRF_COOKIE, "")
        header = request.headers.get("x-csrf-token", "")
        if not cookie or not hmac.compare_digest(cookie, header):
            return JSONResponse(
                error_body("csrf", "Token CSRF ausente o inválido."), status_code=403
            )
    return await call_next(request)
