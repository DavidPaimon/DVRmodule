import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.config import Settings
from app.core.allowed_actions import load_allowed_actions
from app.core.bodylimit import BodyLimitMiddleware
from app.core.cms_client import CmsClient
from app.core.crypto import make_fernet
from app.core.csrf import csrf_middleware
from app.core.errors import AppError, error_body
from app.core.headers import SecurityHeadersMiddleware, security_headers
from app.core.ratelimit import LoginRateLimiter
from app.core.session import clear_session_cookies, renew_middleware
from app.routers import auth, cms, health

log = logging.getLogger("dvr")


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or Settings()  # type: ignore[call-arg]
    for noisy in ("httpx", "httpcore"):
        logging.getLogger(noisy).setLevel(logging.WARNING)  # sus URLs llevan el jsession

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        app.state.cms = CmsClient(settings)
        yield
        await app.state.cms.aclose()

    app = FastAPI(title="DVRmodule BFF", lifespan=lifespan)
    app.state.settings = settings
    app.state.fernet = make_fernet(settings.secrets)
    app.state.limiter = LoginRateLimiter(
        settings.login_max_attempts, settings.login_max_attempts_per_account,
        settings.login_window_seconds,
    )
    app.state.me_cache = {}
    app.state.revoked = {}
    app.state.allowed_actions = load_allowed_actions(settings.extra_allowed_actions)

    @app.exception_handler(AppError)
    async def on_app_error(request: Request, exc: AppError) -> JSONResponse:
        response = JSONResponse(
            error_body(exc.code, exc.message, **exc.extra),
            status_code=exc.status, headers=exc.headers,
        )
        if exc.code == "session_expired":
            clear_session_cookies(response, settings)
        return response

    @app.exception_handler(RequestValidationError)
    async def on_validation(request: Request, exc: RequestValidationError) -> JSONResponse:
        return JSONResponse(error_body("invalid_input", "Datos de entrada inválidos."), 400)

    @app.exception_handler(StarletteHTTPException)
    async def on_http(request: Request, exc: StarletteHTTPException) -> JSONResponse:
        code = "not_found" if exc.status_code == 404 else "http_error"
        return JSONResponse(error_body(code, str(exc.detail)), exc.status_code)

    @app.exception_handler(Exception)
    async def on_unexpected(request: Request, exc: Exception) -> JSONResponse:
        log.error("unhandled %s on %s", type(exc).__name__, request.url.path, exc_info=exc)
        return JSONResponse(
            error_body("internal_error", "Error interno."), 500,
            headers=security_headers(settings),
        )

    app.middleware("http")(renew_middleware)
    app.middleware("http")(csrf_middleware)
    app.add_middleware(BodyLimitMiddleware, settings=settings)

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.allowed_origins,
        allow_credentials=True,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["Content-Type", "X-CSRF-Token"],
    )
    app.add_middleware(SecurityHeadersMiddleware, settings=settings)

    for router in (health.router, auth.router, cms.router):
        app.include_router(router, prefix="/api")
    return app


app = create_app()
