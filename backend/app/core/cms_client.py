import json
import logging
import time
from http.cookiejar import DefaultCookiePolicy
from http.cookies import CookieError, SimpleCookie
from typing import Any
from urllib.parse import urlencode

import httpx

from app.config import Settings
from app.core.errors import AppError
from app.core.metrics import Metrics
from app.core.session import Session

log = logging.getLogger("dvr.cms")

SESSION_EXPIRED_RESULTS = (5, 111002)


class CmsClient:
    def __init__(self, settings: Settings, metrics: Metrics | None = None):
        self.metrics = metrics
        self.base = settings.cms_base_url.rstrip("/")
        self.max_json = settings.max_upstream_json_bytes
        self.http = httpx.AsyncClient(
            timeout=httpx.Timeout(settings.cms_timeout_seconds),
            follow_redirects=False,
        )
        # El cliente es compartido: ninguna cookie del CMS debe persistir entre usuarios.
        self.http.cookies.jar.set_policy(DefaultCookiePolicy(allowed_domains=[]))

    async def aclose(self) -> None:
        await self.http.aclose()

    async def send(self, method: str, action: str, **kwargs: Any) -> httpx.Response:
        return await self.send_url(
            method, f"{self.base}/{action}.action", label=action, **kwargs
        )

    async def send_url(
        self,
        method: str,
        url: str,
        *,
        label: str,
        upstream: str = "cms",
        session: Session | None = None,
        send_cookie: bool = True,
        params: list[tuple[str, str]] | None = None,
        data: list[tuple[str, str]] | None = None,
        json_body: Any = None,
        files: list[tuple[str, tuple[str, Any, str]]] | None = None,
        json_content_type: str | None = None,
    ) -> httpx.Response:
        """`url` la construye siempre el servidor; el cliente nunca aporta host ni esquema."""
        query = list(params or [])
        headers: dict[str, str] = {}
        if session:
            query.append(("jsession", session.jsession))
            if send_cookie:
                headers["Cookie"] = f"JSESSIONID={session.cookie}"
        content = None
        multipart: dict[str, list[str]] | None = None
        if files is not None:
            multipart = {}
            for key, value in data or []:
                multipart.setdefault(key, []).append(value)
        elif data is not None:
            content = urlencode(data)
            headers["Content-Type"] = "application/x-www-form-urlencoded"
        if json_body is not None and json_content_type:
            content = json.dumps(json_body, separators=(",", ":"), ensure_ascii=False).encode()
            headers["Content-Type"] = json_content_type
            json_body = None
        request = self.http.build_request(
            method, url, params=query, headers=headers, content=content, json=json_body,
            data=multipart, files=files,
        )
        started = time.monotonic()
        outcome = "ok"
        try:
            try:
                response = await self.http.send(request, stream=True)
            except httpx.HTTPError as exc:
                outcome = "error"
                log.warning("upstream %s failed: %s", label, type(exc).__name__)
                raise AppError(502, "upstream_unavailable", "CMS no disponible.") from None
            if response.status_code >= 300:
                outcome = f"http_{response.status_code // 100}xx"
                await response.aclose()
                log.warning("upstream %s status %s", label, response.status_code)
                raise AppError(502, "upstream_unavailable", "CMS no disponible.")
            return response
        finally:
            if self.metrics:
                self.metrics.observe_upstream(upstream, outcome, time.monotonic() - started)

    async def read_bytes(self, response: httpx.Response) -> bytes:
        buf = bytearray()
        try:
            async for chunk in response.aiter_bytes():
                buf += chunk
                if len(buf) > self.max_json:
                    raise AppError(502, "upstream_too_large", "Respuesta del CMS demasiado grande.")
        except httpx.HTTPError as exc:
            log.warning("upstream read failed: %s", type(exc).__name__)
            raise AppError(502, "upstream_unavailable", "CMS no disponible.") from None
        finally:
            await response.aclose()
        return bytes(buf)

    async def read_json(self, response: httpx.Response) -> Any:
        raw = await self.read_bytes(response)
        try:
            return json.loads(raw)
        except ValueError:
            raise AppError(
                502, "upstream_invalid_response", "Respuesta inválida del CMS."
            ) from None

    async def call_json(self, method: str, action: str, **kwargs: Any) -> Any:
        return await self.read_json(await self.send(method, action, **kwargs))


def check_result(data: Any) -> None:
    if not isinstance(data, dict):
        return
    result = data.get("result")
    if result in SESSION_EXPIRED_RESULTS:
        raise AppError(401, "session_expired", "La sesión del CMS expiró.")
    if result not in (None, 0):
        message = data.get("message")
        clean = ""
        if isinstance(message, str):
            clean = "".join(c for c in message if c.isprintable())[:200]
        raise AppError(
            422, "cms_error", clean or "Error del CMS.",
            extra={"cmsResult": result},
        )


def extract_jsessionid(response: httpx.Response) -> str | None:
    for header in response.headers.get_list("set-cookie"):
        jar: SimpleCookie = SimpleCookie()
        try:
            jar.load(header)
        except CookieError:
            continue
        if "JSESSIONID" in jar and jar["JSESSIONID"].value:
            return jar["JSESSIONID"].value
    return None
