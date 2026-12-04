import logging
import re
import time
import uuid

from starlette.types import ASGIApp, Message, Receive, Scope, Send

from app.core.logging import request_id_var
from app.core.metrics import Metrics

REQUEST_ID_RE = re.compile(r"[A-Za-z0-9._-]{8,64}")
access = logging.getLogger("dvr.access")


def route_template(scope: Scope) -> str:
    """Plantilla completa (con el prefijo del router) para etiquetas de cardinalidad acotada."""
    route = scope.get("route")
    if route is None:
        return "unmatched"
    resolved = route.path
    for name, value in scope.get("path_params", {}).items():
        pattern = r"\{" + re.escape(name) + r"(:\w+)?\}"
        resolved = re.sub(pattern, lambda _, v=str(value): v, resolved)
    path = scope["path"]
    prefix = path[: -len(resolved)] if resolved and path.endswith(resolved) else ""
    return prefix + route.path


class ObservabilityMiddleware:
    """request_id (se acepta el del cliente si es válido), log de acceso y métricas."""

    def __init__(self, app: ASGIApp, metrics: Metrics):
        self.app = app
        self.metrics = metrics

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        incoming = dict(scope["headers"]).get(b"x-request-id", b"").decode("latin-1")
        request_id = incoming if REQUEST_ID_RE.fullmatch(incoming) else uuid.uuid4().hex
        token = request_id_var.set(request_id)
        state = scope.setdefault("state", {})
        status = 500
        started = time.monotonic()

        async def send_with_id(message: Message) -> None:
            nonlocal status
            if message["type"] == "http.response.start":
                status = message["status"]
                message["headers"] = [*message["headers"], (b"x-request-id", request_id.encode())]
            await send(message)

        try:
            await self.app(scope, receive, send_with_id)
        finally:
            seconds = time.monotonic() - started
            route = route_template(scope)
            session = state.get("session")
            self.metrics.observe_request(scope["method"], route, status, seconds)
            access.info("request", extra={
                "method": scope["method"], "path": scope["path"], "route": route,
                "status": status, "duration_ms": round(seconds * 1000),
                "account": session.account if session else None,
            })
            request_id_var.reset(token)
