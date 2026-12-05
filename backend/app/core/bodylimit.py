import json

from starlette.types import ASGIApp, Message, Receive, Scope, Send

from app.config import Settings
from app.core.uploads import OVERHEAD

BODY = json.dumps({"code": "payload_too_large", "message": "Cuerpo demasiado grande."}).encode()
UPLOAD_PREFIXES = ("/api/cms/", "/api/rest/")


class BodyLimitMiddleware:
    """Límite de cuerpo por Content-Length y cortando el stream (chunked)."""

    def __init__(self, app: ASGIApp, settings: Settings):
        self.app = app
        self.default = settings.max_request_body_bytes
        self.auth = settings.max_auth_body_bytes
        self.upload = settings.max_upload_bytes + OVERHEAD

    async def _reject(self, send: Send) -> None:
        await send({
            "type": "http.response.start", "status": 413,
            "headers": [
                (b"content-type", b"application/json"),
                (b"content-length", str(len(BODY)).encode()),
            ],
        })
        await send({"type": "http.response.body", "body": BODY})

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        headers = dict(scope["headers"])
        path = scope["path"]
        limit = self.auth if path.startswith("/api/auth/") else self.default
        ctype = headers.get(b"content-type", b"").lower()
        if path.startswith(UPLOAD_PREFIXES) and ctype.startswith(b"multipart/form-data"):
            limit = self.upload
        declared = headers.get(b"content-length", b"")
        if declared.isdigit() and int(declared) > limit:
            await self._reject(send)
            return

        seen = 0
        rejected = False

        async def limited_receive() -> Message:
            nonlocal seen, rejected
            if rejected:
                return {"type": "http.disconnect"}
            message = await receive()
            if message["type"] == "http.request":
                seen += len(message.get("body", b""))
                if seen > limit:
                    rejected = True
                    await self._reject(send)
                    return {"type": "http.disconnect"}
            return message

        async def guarded_send(message: Message) -> None:
            if not rejected:
                await send(message)

        await self.app(scope, limited_receive, guarded_send)
