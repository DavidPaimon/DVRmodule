"""Proxy de medios hacia el CMS (HLS, HTTP-FLV, reproducción, descargas, imágenes).

El jsession del usuario se inyecta aquí y nunca llega al navegador. Solo GET, host fijo
desde configuración, lista cerrada de rutas y parámetros validados.
"""

import hashlib
import logging
import re
import time
from collections import deque
from collections.abc import AsyncIterator, Callable
from typing import Any
from urllib.parse import parse_qsl, quote, unquote, urlencode, urljoin, urlsplit

import httpx
from fastapi import APIRouter, Depends, Request, Response
from fastapi.responses import JSONResponse, StreamingResponse

from app.config import Settings
from app.core.errors import AppError
from app.core.session import Session, get_session

router = APIRouter(prefix="/media")
SessionDep = Depends(get_session)

# httpx registra la URL completa (con jsession) a nivel INFO: se silencia.
logging.getLogger("httpx").setLevel(logging.WARNING)
logging.getLogger("httpcore").setLevel(logging.WARNING)
log = logging.getLogger("dvr.media")

DEV_RE = re.compile(r"[A-Za-z0-9_\-]{1,32}")
# Los FPATH reales del CMS usan `\gStorage\STOMEDIA\...` (barra invertida), por eso se admite `\`;
# se excluyen `:` (unidades C:) y `%` (codificaciones que evaden filtros).
PATH_RE = re.compile(r"[A-Za-z0-9_\-./\\ ()\[\]@+,=]{1,512}")
MEDIA_EXT_RE = re.compile(
    r".*\.(picfile|jpg|jpeg|png|gif|bmp|webp|mp4|avi|mkv|mov|flv|wav|mp3|aac|h264|264|ts)"
    r"(-\d{1,12}-\d{1,12})?",
    re.IGNORECASE,
)
IMAGE_TYPES = frozenset({"image/jpeg", "image/png", "image/gif", "image/bmp", "image/webp"})
IMAGE_HEADERS = {
    "content-security-policy": "sandbox; default-src 'none'",
    "x-content-type-options": "nosniff",
}
HLS_QUERY_KEYS = frozenset(
    {"x", "t", "ts", "id", "sid", "seq", "start", "end", "expires", "sign", "token", "key",
     "stream"}
)
NAME_RE = re.compile(r"[^A-Za-z0-9_.\- ]")
HLS_PATH_RE = re.compile(r"[A-Za-z0-9_\-./]{1,300}")
HLS_QUERY_RE = re.compile(r"[A-Za-z0-9_=&.\-%]{0,300}")
HLS_EXT = (".ts", ".m3u8", ".m4s", ".mp4", ".aac", ".key")
URI_ATTR_RE = re.compile(r'URI="([^"]*)"')
MAX_PLAYLIST_BYTES = 1024 * 1024
RANGE_RE = re.compile(r"bytes=\d*-\d*")
PASS_HEADERS = ("content-type", "content-range", "accept-ranges", "content-length")


# ---------------------------------------------------------------- validación

def _bad(msg: str = "Parámetros inválidos.") -> AppError:
    return AppError(400, "invalid_input", msg)


def _dev(value: str) -> str:
    if not DEV_RE.fullmatch(value):
        raise _bad("Identificador de dispositivo inválido.")
    return value


def _int(value: int, lo: int, hi: int, name: str) -> int:
    if not lo <= value <= hi:
        raise _bad(f"Parámetro {name} fuera de rango.")
    return value


def _path(value: str, *, media_only: bool = True) -> str:
    norm = value.replace("\\", "/")
    if (
        not PATH_RE.fullmatch(value) or ".." in norm.split("/") or norm.startswith("//")
        or (media_only and not MEDIA_EXT_RE.fullmatch(value))
    ):
        raise _bad("Ruta de archivo inválida.")
    return value


def _safe_name(value: str, default: str) -> str:
    name = NAME_RE.sub("_", value).strip(" .")[:100]
    return name or default


# ---------------------------------------------------------------- upstream

def _base(settings: Settings, port: int) -> str:
    split = urlsplit(settings.cms_media_url or settings.cms_base_url)
    host = split.hostname or ""
    if ":" in host:
        host = f"[{host}]"
    scheme = split.scheme if split.scheme in ("http", "https") else "http"
    return f"{scheme}://{host}:{port + settings.media_port_offset}"


def _stream_base(request: Request) -> str:
    s: Settings = request.app.state.settings
    return _base(s, s.media_stream_port)


def _storage_base(request: Request) -> str:
    s: Settings = request.app.state.settings
    return _base(s, s.media_storage_port)


def _http(request: Request) -> httpx.AsyncClient:
    return request.app.state.cms.http


async def _open(
    request: Request, url: str, params: list[tuple[str, str]], headers: dict[str, str] | None = None
) -> httpx.Response:
    hdrs = {"Accept-Encoding": "identity", **(headers or {})}
    try:
        req = _http(request).build_request("GET", url, params=params, headers=hdrs)
        resp = await _http(request).send(req, stream=True)
    except httpx.TimeoutException:
        raise AppError(504, "upstream_timeout", "El CMS tardó demasiado en responder.") from None
    except httpx.HTTPError as exc:
        log.warning("media upstream failed: %s", type(exc).__name__)
        raise AppError(502, "upstream_unavailable", "Servidor de medios no disponible.") from None
    if resp.status_code in (200, 206):
        return resp
    status = resp.status_code
    await resp.aclose()
    if status == 416:
        raise AppError(416, "range_not_satisfiable", "Rango no satisfacible.")
    if status == 404:
        raise AppError(404, "not_found", "Recurso no encontrado en el servidor de medios.")
    log.warning("media upstream status %s", status)
    raise AppError(502, "upstream_unavailable", "Servidor de medios no disponible.")


async def _read_small(resp: httpx.Response, limit: int) -> bytes:
    buf = bytearray()
    try:
        async for chunk in resp.aiter_raw():
            buf += chunk
            if len(buf) > limit:
                raise AppError(502, "upstream_too_large", "Respuesta demasiado grande.")
    except httpx.HTTPError:
        raise AppError(502, "upstream_unavailable", "Servidor de medios no disponible.") from None
    finally:
        await resp.aclose()
    return bytes(buf)


def _json_error(raw: bytes) -> AppError:
    import json

    result: Any = None
    try:
        data = json.loads(raw)
        result = data.get("result") if isinstance(data, dict) else None
    except ValueError:
        pass
    if result in (5, 111002):
        return AppError(401, "session_expired", "La sesión del CMS expiró.")
    return AppError(
        422, "cms_error", "El servidor de medios rechazó la solicitud.", extra={"cmsResult": result}
    )


async def _json_call(request: Request, url: str, params: list[tuple[str, str]]) -> dict[str, Any]:
    import json

    resp = await _open(request, url, params)
    raw = await _read_small(resp, 5 * 1024 * 1024)
    try:
        data = json.loads(raw)
    except ValueError:
        raise AppError(
            502, "upstream_invalid_response", "Respuesta inválida del servidor de medios."
        ) from None
    if not isinstance(data, dict):
        raise AppError(
            502, "upstream_invalid_response", "Respuesta inválida del servidor de medios."
        )
    if data.get("result") in (5, 111002):
        raise AppError(401, "session_expired", "La sesión del CMS expiró.")
    return data


# ------------------------------------------------- identidad, caché y límites por sesión

def sid_of(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()[:16]


def _sid(request: Request) -> str:
    """Id de la sesión BFF (hash de su cookie); el jsession no se usa como clave suelta."""
    return sid_of(request.cookies.get(request.app.state.settings.session_cookie, ""))


def _rate_limit(request: Request) -> None:
    """Límite por sesión de consultas al CMS (en memoria; falla cerrado al superarse)."""
    state = request.app.state
    if not hasattr(state, "media_rate"):
        state.media_rate = {}
    hits: dict[str, deque[float]] = state.media_rate
    now = time.monotonic()
    if len(hits) > 5000:
        for k in [k for k, q in hits.items() if not q or now - q[-1] > 60]:
            del hits[k]
    q = hits.setdefault(_sid(request), deque())
    while q and now - q[0] > 60:
        q.popleft()
    if len(q) >= request.app.state.settings.media_lookup_rate_per_minute:
        raise AppError(
            429, "rate_limited", "Demasiadas consultas; espera un momento.",
            headers={"Retry-After": "10"},
        )
    q.append(now)


# ---------------------------------------------------------------- cupo de streams

def slotkey(session: Session, request: Request) -> str:
    return f"{session.jsession}:{_sid(request)}"


def _acquire(request: Request, session: Session) -> Callable[[], None]:
    state = request.app.state
    if not hasattr(state, "media_slots"):
        state.media_slots = {}
    slots: dict[str, int] = state.media_slots
    cfg: Settings = state.settings
    key = slotkey(session, request)
    if slots.get(key, 0) >= cfg.media_max_streams_per_session or (
        sum(slots.values()) >= cfg.media_max_streams_total
    ):
        raise AppError(
            429, "too_many_streams", "Demasiadas reproducciones simultáneas.",
            headers={"Retry-After": "5"},
        )
    slots[key] = slots.get(key, 0) + 1
    done = False

    def release() -> None:
        nonlocal done
        if done:
            return
        done = True
        slots[key] = slots.get(key, 1) - 1
        if slots[key] <= 0:
            slots.pop(key, None)

    return release


class _Aborted(Exception):
    """Cuerpo que supera el límite: se corta la conexión en vez de truncar en silencio."""


async def _body(
    resp: httpx.Response, release: Callable[[], None], limit: int = 0
) -> AsyncIterator[bytes]:
    sent = 0
    try:
        async for chunk in resp.aiter_raw():
            sent += len(chunk)
            if limit and sent > limit:
                log.warning("media body exceeded limit; aborting")
                raise _Aborted
            yield chunk
    except httpx.HTTPError:
        pass  # corte del upstream: se cierra el cuerpo sin excepción
    finally:  # también se ejecuta al cancelarse por desconexión del cliente
        await resp.aclose()
        release()


async def _relay(
    request: Request,
    session: Session,
    url: str,
    params: list[tuple[str, str]],
    *,
    limit: int = 0,
    default_type: str = "application/octet-stream",
    force_type: Callable[[str], str] | None = None,
    extra_headers: dict[str, str] | None = None,
    ranged: bool = True,
    upstream_headers: dict[str, str] | None = None,
) -> Response:
    release = _acquire(request, session)
    try:
        fwd: dict[str, str] = dict(upstream_headers or {})
        rng = request.headers.get("range")
        if ranged and rng:
            if not RANGE_RE.fullmatch(rng.strip()):
                raise AppError(416, "range_not_satisfiable", "Rango no válido.")
            fwd["Range"] = rng.strip()
            if "if-range" in request.headers:
                fwd["If-Range"] = request.headers["if-range"][:100]
        resp = await _open(request, url, params, fwd)
        ctype = resp.headers.get("content-type", "").lower()
        if "json" in ctype or ctype.startswith("text/"):
            raise _json_error(await _read_small(resp, 64 * 1024))
    except BaseException:
        release()
        raise
    headers = {h: resp.headers[h] for h in PASS_HEADERS if h in resp.headers}
    if "content-type" not in headers:
        headers["content-type"] = default_type
    if force_type:
        headers["content-type"] = force_type(headers["content-type"])
    if limit and int(headers.get("content-length", "0") or 0) > limit:
        await resp.aclose()
        release()
        raise AppError(413, "payload_too_large", "El archivo supera el límite permitido.")
    headers.update(extra_headers or {})
    return StreamingResponse(
        _body(resp, release, limit), status_code=resp.status_code, headers=headers
    )


def _auth(session: Session, params: list[tuple[str, str]]) -> list[tuple[str, str]]:
    return [*params, ("jsession", session.jsession)]


# ---------------------------------------------------------------- vivo

def _live_params(dev: str, channel: int, stream: int, av: int) -> list[tuple[str, str]]:
    _dev(dev)
    if av == 2:
        _int(channel, -1, 98, "channel")
        channel = 98 if channel == -1 else channel
        return [("AVType", "2"), ("DevIDNO", dev), ("Channel", str(channel))]
    _int(channel, 0, 63, "channel")
    _int(stream, 0, 1, "stream")
    return [("AVType", "1"), ("DevIDNO", dev), ("Channel", str(channel)), ("Stream", str(stream))]


@router.get("/lookup")
async def lookup(
    request: Request, devIdno: str, channel: int = 0, avType: int = 1,
    session: Session = SessionDep,
) -> JSONResponse:
    """Comprueba que el dispositivo puede transmitir (/3/1). No expone hosts internos."""
    _dev(devIdno)
    _int(avType, 1, 2, "avType")
    _int(channel, -1, 98, "channel")
    s: Settings = request.app.state.settings
    chn = 98 if avType == 2 and channel == -1 else channel
    if not hasattr(request.app.state, "media_lookup_cache"):
        request.app.state.media_lookup_cache = {}
    cache: dict[tuple[str, str, int, int], tuple[float, dict[str, Any]]]
    cache = request.app.state.media_lookup_cache
    key = (_sid(request), devIdno, chn, avType)
    now = time.monotonic()
    hit = cache.get(key)
    if hit and hit[0] > now:
        data = hit[1]
    else:
        _rate_limit(request)
        data = await _json_call(
            request, f"{_base(s, s.media_lookup_port)}/3/1",
            _auth(session, [("MediaType", "1"), ("Type", "0"), ("AVType", str(avType)),
                            ("DevIDNO", devIdno), ("Channel", str(chn))]),
        )
        if len(cache) > 1000:
            cache.clear()
        cache[key] = (now + s.media_lookup_cache_ttl_seconds, data)
    result = data.get("result")
    if result not in (0, None):
        raise AppError(
            422, "device_unavailable",
            "El dispositivo no puede transmitir (fuera de línea o sin soporte).",
            extra={"cmsResult": result},
        )
    return JSONResponse({"available": True})


@router.get("/live")
async def live(
    request: Request, devIdno: str, channel: int = 0, stream: int = 1, format: str = "hls",
    check: bool = True, session: Session = SessionDep,
) -> JSONResponse:
    """URL de reproducción en vivo (relativa al origen del BFF), sin jsession."""
    _live_params(devIdno, channel, stream, 1)
    if format not in ("hls", "flv"):
        raise _bad("Formato no soportado (hls|flv).")
    if check:
        await lookup(request, devIdno, channel, 1, session)
    q = urlencode({"devIdno": devIdno, "channel": channel, "stream": stream})
    if format == "hls":
        return JSONResponse({"url": f"/api/media/hls/playlist?{q}", "type": "hls"})
    return JSONResponse({"url": f"/api/media/flv?{q}", "type": "flv"})


@router.get("/flv")
async def flv(
    request: Request, devIdno: str, channel: int = 0, stream: int = 1, avType: int = 1,
    session: Session = SessionDep,
) -> Response:
    """Flujo HTTP-FLV continuo (vivo avType=1, escucha avType=2) para mpegts.js."""
    _int(avType, 1, 2, "avType")
    params = _live_params(devIdno, channel, stream, avType)
    return await _relay(
        request, session, f"{_stream_base(request)}/3/3", _auth(session, params),
        default_type="video/x-flv", ranged=False,
    )


# ---------------------------------------------------------------- HLS

def _rewrite_uri(uri: str, upstream_url: str, base_origin: str) -> str:
    absolute = urljoin(upstream_url, uri.strip())
    parts = urlsplit(absolute)
    if f"{parts.scheme}://{parts.netloc}" != base_origin:
        raise AppError(502, "upstream_invalid_response", "Playlist con host no permitido.")
    path = parts.path
    if (
        not path.startswith("/hls/") or not HLS_PATH_RE.fullmatch(path)
        or ".." in path or not path.lower().endswith(HLS_EXT)
    ):
        raise AppError(502, "upstream_invalid_response", "Playlist con ruta no permitida.")
    pairs = [(k, v) for k, v in parse_qsl(parts.query, keep_blank_values=True)
             if k in HLS_QUERY_KEYS]
    q = urlencode(pairs)
    if not HLS_QUERY_RE.fullmatch(q):
        q = ""
    out = f"/api/media/hls/file?path={quote(path, safe='')}"
    return f"{out}&q={quote(q, safe='')}" if q else out


def rewrite_playlist(text: str, upstream_url: str, base_origin: str) -> str:
    lines: list[str] = []
    for line in text.splitlines():
        stripped = line.strip()
        if not stripped:
            lines.append(line)
        elif stripped.startswith("#"):
            lines.append(URI_ATTR_RE.sub(
                lambda m: f'URI="{_rewrite_uri(m.group(1), upstream_url, base_origin)}"', line
            ))
        else:
            lines.append(_rewrite_uri(stripped, upstream_url, base_origin))
    return "\n".join(lines) + "\n"


async def _playlist(
    request: Request, session: Session, path: str, query: list[tuple[str, str]]
) -> Response:
    base = _stream_base(request)
    url = f"{base}{path}"
    release = _acquire(request, session)
    try:
        resp = await _open(request, url, _auth(session, query))
        raw = await _read_small(resp, MAX_PLAYLIST_BYTES)
    finally:
        release()
    text = raw.decode("utf-8", "replace")
    if not text.lstrip().startswith("#EXTM3U"):
        raise _json_error(raw)
    body = rewrite_playlist(text, url, base)
    return Response(body, media_type="application/vnd.apple.mpegurl")


@router.get("/hls/playlist")
async def hls_playlist(
    request: Request, devIdno: str, channel: int = 0, stream: int = 1,
    session: Session = SessionDep,
) -> Response:
    _live_params(devIdno, channel, stream, 1)
    return await _playlist(request, session, f"/hls/1_{devIdno}_{channel}_{stream}.m3u8", [])


@router.get("/hls/file")
async def hls_file(
    request: Request, path: str, q: str = "", session: Session = SessionDep
) -> Response:
    path = unquote(path)
    if (
        not path.startswith("/hls/") or not HLS_PATH_RE.fullmatch(path) or ".." in path
        or not path.lower().endswith(HLS_EXT) or not HLS_QUERY_RE.fullmatch(q)
    ):
        raise _bad("Ruta HLS no permitida.")
    query = parse_qsl(q, keep_blank_values=True)
    if any(k not in HLS_QUERY_KEYS for k, _ in query):
        raise _bad("Parámetro HLS no permitido.")
    if path.lower().endswith(".m3u8"):
        return await _playlist(request, session, path, query)
    return await _relay(
        request, session, f"{_stream_base(request)}{path}", _auth(session, query),
        default_type="video/mp2t",
    )


# ---------------------------------------------------------------- grabaciones

@router.get("/files")
async def files(
    request: Request, devIdno: str, year: int, mon: int, day: int, beg: int = 0, end: int = 86399,
    loc: int = 1, chn: int = -1, fileAttr: int = 2, recType: int = -1, arm1: int = 0, arm2: int = 0,
    yearEnd: int | None = None, monEnd: int | None = None, dayEnd: int | None = None,
    jt1078: bool = False, session: Session = SessionDep,
) -> JSONResponse:
    """Consulta de grabaciones (/3/5 DownType=8|2). Respuesta del CMS tal cual (`files[]`)."""
    _dev(devIdno)
    _int(year, 0, 99, "year")
    _int(mon, 1, 12, "mon")
    _int(day, 1, 31, "day")
    _int(beg, 0, 86399, "beg")
    _int(end, 1, 172800, "end")
    _int(loc, 1, 5, "loc")
    _int(chn, -1, 63, "chn")
    _int(fileAttr, 1, 5, "fileAttr")
    _int(recType, -1, 1, "recType")
    _int(arm1, 0, 2**32 - 1, "arm1")
    _int(arm2, 0, 2**32 - 1, "arm2")
    params = [
        ("DownType", "8" if jt1078 else "2"), ("DevIDNO", devIdno), ("LOC", str(loc)),
        ("CHN", str(chn)), ("YEAR", str(year)), ("MON", str(mon)), ("DAY", str(day)),
        ("RECTYPE", str(recType)), ("FILEATTR", str(fileAttr)), ("BEG", str(beg)),
        ("END", str(end)), ("ARM1", str(arm1)), ("ARM2", str(arm2)),
    ]
    if yearEnd is not None and monEnd is not None and dayEnd is not None:
        params += [("YEARE", str(_int(yearEnd, 0, 99, "yearEnd"))),
                   ("MONE", str(_int(monEnd, 1, 12, "monEnd"))),
                   ("DAYE", str(_int(dayEnd, 1, 31, "dayEnd")))]
    data = await _json_call(request, f"{_stream_base(request)}/3/5", _auth(session, params))
    if data.get("result") not in (0, None):
        raise AppError(
            422, "cms_error", "El servidor de medios rechazó la consulta.",
            extra={"cmsResult": data.get("result")},
        )
    return JSONResponse(data)


@router.get("/playback")
async def playback(
    request: Request, devIdno: str, file: str, loc: int = 1, svr: int = 0, chn: int = 0,
    beg: int = 0, end: int = 0, playBeg: int = 0, playEnd: int = 0, playChn: str = "",
    iframe: int = 0, session: Session = SessionDep,
) -> Response:
    """Reproducción remota en HTTP-FLV (/3/5 DownType=5). Admite Range."""
    _dev(devIdno)
    _path(file, media_only=False)
    _int(loc, 1, 5, "loc")
    _int(svr, 0, 2**31, "svr")
    _int(chn, 0, 63, "chn")
    _int(beg, 0, 172800, "beg")
    _int(end, 0, 172800, "end")
    _int(playBeg, 0, 2**31, "playBeg")
    _int(playEnd, 0, 2**31, "playEnd")
    _int(iframe, 0, 1, "iframe")
    if playChn and not re.fullmatch(r"[0-9,]{1,64}", playChn):
        raise _bad("playChn inválido.")
    params = [
        ("DownType", "5"), ("DevIDNO", devIdno), ("FILELOC", str(loc)), ("FILESVR", str(svr)),
        ("FILECHN", str(chn)), ("FILEBEG", str(beg)), ("FILEEND", str(end)),
        ("PLAYIFRM", str(iframe)), ("PLAYFILE", file), ("PLAYBEG", str(playBeg)),
        ("PLAYEND", str(playEnd)), ("PLAYCHN", playChn or str(chn)),
    ]
    return await _relay(
        request, session, f"{_stream_base(request)}/3/5", _auth(session, params),
        default_type="video/x-flv",
    )


# ---------------------------------------------------------------- descargas e imágenes

def _file_params(
    dev: str, path: str, length: int, offset: int, mtype: int, name: str
) -> list[tuple[str, str]]:
    _dev(dev)
    _path(path)
    _int(length, 0, 2**40, "length")
    _int(offset, 0, 2**40, "offset")
    _int(mtype, 1, 5, "mtype")
    return [("DevIDNO", dev), ("FLENGTH", str(length)), ("FOFFSET", str(offset)),
            ("MTYPE", str(mtype)), ("FPATH", path), ("SAVENAME", name)]


@router.get("/download")
async def download(
    request: Request, devIdno: str, path: str, length: int, offset: int = 0, mtype: int = 1,
    name: str = "archivo", storage: bool = False, session: Session = SessionDep,
) -> Response:
    """Descarga de archivo (/3/5 DownType=3; storage=true usa el servidor de almacenamiento)."""
    safe = _safe_name(name, "archivo")
    params = [("DownType", "3"), *_file_params(devIdno, path, length, offset, mtype, safe)]
    base = _storage_base(request) if storage else _stream_base(request)
    s: Settings = request.app.state.settings
    return await _relay(
        request, session, f"{base}/3/5", _auth(session, params),
        limit=s.media_max_download_bytes,
        extra_headers={"content-disposition": f"attachment; filename=\"{safe}\""},
    )


def _as_image(ctype: str) -> str:
    base = ctype.split(";")[0].strip().lower()
    return base if base in IMAGE_TYPES else "image/jpeg"


@router.get("/image")
async def image(
    request: Request, devIdno: str, path: str, length: int, offset: int = 0, mtype: int = 1,
    name: str = "imagen.jpg", session: Session = SessionDep,
) -> Response:
    """Imagen capturada en el servidor de almacenamiento (/3/5 Type=3), en línea (<img>)."""
    safe = _safe_name(name, "imagen.jpg")
    params = [("Type", "3"), *_file_params(devIdno, path, length, offset, mtype, safe)]
    s: Settings = request.app.state.settings
    return await _relay(
        request, session, f"{_storage_base(request)}/3/5", _auth(session, params),
        limit=s.media_max_image_bytes, force_type=_as_image, default_type="image/jpeg",
        extra_headers={**IMAGE_HEADERS, "content-disposition": f"inline; filename=\"{safe}\""},
    )


@router.get("/alarm-image")
async def alarm_image(
    request: Request, path: str, length: int, offset: int = 0, name: str = "alarma.jpg",
    session: Session = SessionDep,
) -> Response:
    """Imagen/adjunto de alarma vía la web del CMS (MobileAction_imageName)."""
    _path(path)
    _int(length, 0, 2**40, "length")
    _int(offset, 0, 2**40, "offset")
    safe = _safe_name(name, "alarma.jpg")
    s: Settings = request.app.state.settings
    # El CMS espera FPATH con doble codificación (doc 18-video-evidence).
    params = [("FLENGTH", str(length)), ("FOFFSET", str(offset)),
              ("FPATH", quote(path, safe="")), ("MTYPE", "1"), ("SAVENAME", safe),
              ("jsession", session.jsession)]
    return await _relay(
        request, session, f"{s.cms_base_url.rstrip('/')}/MobileAction_imageName.action", params,
        limit=s.media_max_image_bytes, force_type=_as_image, default_type="image/jpeg",
        extra_headers={**IMAGE_HEADERS, "content-disposition": f"inline; filename=\"{safe}\""},
        upstream_headers={"Cookie": f"JSESSIONID={session.cookie}"},
    )
