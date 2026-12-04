import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.config import Settings
from app.core.bodylimit import BodyLimitMiddleware
from app.core.clientip import parse_networks
from app.core.cms_client import CmsClient
from app.core.crypto import make_fernet
from app.core.csrf import csrf_middleware
from app.core.errors import AppError, error_body, store_unavailable_response
from app.core.headers import SecurityHeadersMiddleware, security_headers
from app.core.logging import configure_logging
from app.core.metrics import Metrics
from app.core.observability import ObservabilityMiddleware
from app.core.session import clear_session_cookies, renew_middleware
from app.core.store import Store, StoreUnavailable, make_store
from app.routers import health

log = logging.getLogger("dvr")


def build_base_app(
    settings: Settings, store: Store | None = None, title: str = "DVRmodule BFF"
) -> FastAPI:
    """App común a `api` y `media`: middlewares, errores, Store, sesión, health/ready/metrics.

    Cada punto de entrada añade después sus routers.
    """
    configure_logging(settings.log_level)
    for noisy in ("httpx", "httpcore"):
        logging.getLogger(noisy).setLevel(logging.WARNING)  # sus URLs llevan el jsession

    metrics = Metrics()

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        app.state.cms = CmsClient(settings, metrics)
        yield
        await app.state.cms.aclose()
        await app.state.store.aclose()

    app = FastAPI(title=title, lifespan=lifespan)
    app.state.settings = settings
    app.state.fernet = make_fernet(settings.secrets)
    app.state.store = store or make_store(settings)
    app.state.metrics = metrics
    app.state.trusted_proxies = parse_networks(settings.trusted_proxies)

    @app.exception_handler(AppError)
    async def on_app_error(request: Request, exc: AppError) -> JSONResponse:
        response = JSONResponse(
            error_body(exc.code, exc.message, **exc.extra),
            status_code=exc.status, headers=exc.headers,
        )
        if exc.code == "session_expired":
            clear_session_cookies(response, settings)
        return response

    @app.exception_handler(StoreUnavailable)
    async def on_store_down(request: Request, exc: StoreUnavailable) -> JSONResponse:
        log.error("store unavailable: %s", exc)
        return store_unavailable_response()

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
        allow_headers=["Content-Type", "X-CSRF-Token", "X-Request-ID"],
    )
    app.add_middleware(SecurityHeadersMiddleware, settings=settings)
    app.add_middleware(ObservabilityMiddleware, metrics=metrics)

    app.include_router(health.router, prefix="/api")
    if settings.metrics_enabled:
        app.include_router(health.metrics_router)
    return app
