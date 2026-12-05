import logging

from fastapi.responses import JSONResponse
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from app.config import Settings
from app.core.errors import error_body
from app.core.headers import security_headers

log = logging.getLogger("dvr")


class UnhandledErrorMiddleware:
    """Responde 500 dentro de la pila (ServerErrorMiddleware queda fuera de ella y perdería
    `X-Request-ID` y las cabeceras de seguridad)."""

    def __init__(self, app: ASGIApp, settings: Settings):
        self.app = app
        self.headers = security_headers(settings)

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        started = False

        async def tracked_send(message: Message) -> None:
            nonlocal started
            if message["type"] == "http.response.start":
                started = True
            await send(message)

        try:
            await self.app(scope, receive, tracked_send)
        except Exception as exc:
            if started:
                raise
            log.error("unhandled %s on %s", type(exc).__name__, scope["path"], exc_info=exc)
            response = JSONResponse(
                error_body("internal_error", "Error interno."), 500, headers=self.headers
            )
            await response(scope, receive, send)
