from collections.abc import Sequence

from fastapi import APIRouter, FastAPI

from app.config import Settings
from app.core.allowed_actions import load_allowed_actions
from app.core.allowed_rest import load_allowed_rest_prefixes
from app.core.base import build_base_app
from app.core.gateway import load_allowed_gw
from app.core.ratelimit import LoginRateLimiter
from app.core.store import Store
from app.routers import auth, cms, gw, rest


def create_app(
    settings: Settings | None = None,
    store: Store | None = None,
    routers: Sequence[APIRouter] | None = None,
) -> FastAPI:
    settings = settings or Settings()  # type: ignore[call-arg]
    app = build_base_app(settings, store)
    app.state.limiter = LoginRateLimiter(
        app.state.store, settings.login_max_attempts, settings.login_max_attempts_per_account,
        settings.login_window_seconds,
    )
    app.state.allowed_actions = load_allowed_actions(settings.extra_allowed_actions)
    app.state.allowed_rest_prefixes = load_allowed_rest_prefixes(
        settings.extra_allowed_rest_prefixes
    )
    app.state.allowed_gw = load_allowed_gw(settings.extra_allowed_gw)
    for router in routers or (auth.router, cms.router, rest.router, gw.router):
        app.include_router(router, prefix="/api")
    return app


app = create_app()
