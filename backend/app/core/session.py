import json
import time
from dataclasses import asdict, dataclass

from cryptography.fernet import Fernet, InvalidToken
from fastapi import Request, Response

from app.config import Settings
from app.core.errors import AppError

SESSION_COOKIE = "dvr_session"
CSRF_COOKIE = "dvr_csrf"


@dataclass(frozen=True)
class Session:
    account: str
    jsession: str
    cookie: str
    exp: int


def seal(fernet: Fernet, session: Session) -> str:
    return fernet.encrypt(json.dumps(asdict(session)).encode()).decode()


def unseal(fernet: Fernet, token: str) -> Session | None:
    try:
        data = json.loads(fernet.decrypt(token.encode()))
        session = Session(
            account=str(data["account"]),
            jsession=str(data["jsession"]),
            cookie=str(data["cookie"]),
            exp=int(data["exp"]),
        )
    except (InvalidToken, ValueError, KeyError, TypeError):
        return None
    return session if session.exp > time.time() else None


def get_session(request: Request) -> Session:
    token = request.cookies.get(SESSION_COOKIE)
    session = unseal(request.app.state.fernet, token) if token else None
    if session is None:
        raise AppError(401, "unauthenticated", "Sesión no válida o expirada.")
    return session


def set_session_cookies(
    response: Response, settings: Settings, fernet: Fernet, session: Session, csrf: str
) -> None:
    common = {
        "max_age": settings.session_ttl_seconds,
        "secure": settings.cookie_secure,
        "samesite": "lax",
        "path": "/",
    }
    response.set_cookie(SESSION_COOKIE, seal(fernet, session), httponly=True, **common)
    response.set_cookie(CSRF_COOKIE, csrf, httponly=False, **common)


def clear_session_cookies(response: Response, settings: Settings) -> None:
    for name in (SESSION_COOKIE, CSRF_COOKIE):
        response.delete_cookie(
            name, path="/", secure=settings.cookie_secure, samesite="lax",
            httponly=name == SESSION_COOKIE,
        )
