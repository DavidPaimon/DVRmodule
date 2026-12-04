import json
import time
from dataclasses import asdict, dataclass, replace

from cryptography.fernet import InvalidToken
from fastapi import Request, Response

from app.config import Settings
from app.core.crypto import csrf_token
from app.core.errors import AppError

RENEW_MIN_SECONDS = 30
LOGOUT_PATH = "/api/auth/logout"


@dataclass(frozen=True)
class Session:
    sid: str
    account: str
    jsession: str
    cookie: str
    exp: int
    idle_exp: int


def seal(fernet, session: Session) -> str:
    return fernet.encrypt(json.dumps(asdict(session)).encode()).decode()


def unseal(fernet, token: str) -> Session | None:
    try:
        data = json.loads(fernet.decrypt(token.encode()))
        session = Session(
            sid=str(data["sid"]),
            account=str(data["account"]),
            jsession=str(data["jsession"]),
            cookie=str(data["cookie"]),
            exp=int(data["exp"]),
            idle_exp=int(data["idle_exp"]),
        )
    except (InvalidToken, ValueError, KeyError, TypeError):
        return None
    now = time.time()
    return session if session.exp > now and session.idle_exp > now else None


def read_session(request: Request) -> Session | None:
    state = request.app.state
    token = request.cookies.get(state.settings.session_cookie)
    session = unseal(state.fernet, token) if token else None
    if session is None or session.sid in state.revoked:
        return None
    return session


def get_session(request: Request) -> Session:
    session = read_session(request)
    if session is None:
        raise AppError(401, "unauthenticated", "Sesión no válida o expirada.")
    return session


def revoke(state, session: Session) -> None:
    now = time.time()
    for sid in [s for s, exp in state.revoked.items() if exp <= now]:
        del state.revoked[sid]
    state.revoked[session.sid] = session.exp
    state.me_cache.pop(session.sid, None)


def set_session_cookies(
    response: Response, settings: Settings, fernet, session: Session, csrf: str
) -> None:
    common = {
        "max_age": max(1, session.idle_exp - int(time.time())),
        "secure": settings.cookie_secure,
        "samesite": "lax",
        "path": "/",
    }
    response.set_cookie(settings.session_cookie, seal(fernet, session), httponly=True, **common)
    response.set_cookie(settings.csrf_cookie, csrf, httponly=False, **common)


def clear_session_cookies(response: Response, settings: Settings) -> None:
    for name in (settings.session_cookie, settings.csrf_cookie):
        response.delete_cookie(
            name, path="/", secure=settings.cookie_secure, samesite="lax",
            httponly=name == settings.session_cookie,
        )


async def renew_middleware(request: Request, call_next):
    """Renovación deslizante de la cookie (idle) con tope en la expiración absoluta."""
    session = read_session(request)
    response = await call_next(request)
    state = request.app.state
    if (
        session is None
        or response.status_code >= 400
        or request.url.path == LOGOUT_PATH
        or session.sid in state.revoked
    ):
        return response
    settings: Settings = state.settings
    idle_exp = min(int(time.time()) + settings.session_idle_seconds, session.exp)
    if idle_exp - session.idle_exp >= RENEW_MIN_SECONDS:
        csrf = request.cookies.get(settings.csrf_cookie) or csrf_token(
            settings.session_secret, session.sid
        )
        set_session_cookies(
            response, settings, state.fernet, replace(session, idle_exp=idle_exp), csrf
        )
    return response
