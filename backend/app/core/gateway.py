import json
import re
from pathlib import Path
from typing import Any

from fastapi import Request

from app.config import GW_TRIPLET_RE, HOST_RE
from app.core.cms_client import CmsClient, check_result
from app.core.errors import AppError
from app.core.session import Session
from app.core.store import StoreUnavailable

_FILE = Path(__file__).with_name("allowed_gw.txt")
SERVERS_ACTION = "StandardLoginAction_getGateStoServer"
# destino -> (campo de la respuesta, viene dentro de una lista)
TARGETS = {
    "gateway": ("gatewayServer", True),
    "storage": ("storageServer", True),
    "user": ("userServer", False),
    "login": ("loginServer", False),
}
HOST_FIELDS = ("clientIp", "clientIp2", "clientIp3", "lanip")
NUMBER_RE = re.compile(r"[0-9]{1,6}")


def load_allowed_gw(extra: list[str]) -> frozenset[str]:
    items = {line.strip() for line in _FILE.read_text().splitlines() if line.strip()}
    items.update(extra)
    invalid = [i for i in items if not GW_TRIPLET_RE.fullmatch(i)]
    if invalid:
        raise ValueError(f"allowed_gw con tripletas inválidas: {invalid[:3]}")
    return frozenset(items)


def _invalid() -> AppError:
    return AppError(502, "upstream_invalid_response", "Respuesta inválida del CMS.")


def _normalize(entry: Any) -> dict[str, Any] | None:
    if not isinstance(entry, dict):
        return None
    port = entry.get("clientPort")
    if isinstance(port, str) and port.isascii() and port.isdigit():
        port = int(port)
    if isinstance(port, bool) or not isinstance(port, int) or not 0 < port < 65536:
        return None
    hosts = [
        entry[f].lower() for f in HOST_FIELDS
        if isinstance(entry.get(f), str) and HOST_RE.fullmatch(entry[f])
    ]
    return {"hosts": hosts, "port": port} if hosts else None


def _normalize_servers(raw: Any) -> dict[str, dict[str, Any]]:
    if not isinstance(raw, dict):
        raise _invalid()
    servers: dict[str, dict[str, Any]] = {}
    for target, (field, in_list) in TARGETS.items():
        entry = raw.get(field)
        if in_list:
            entry = entry[0] if isinstance(entry, list) and entry else None
        if (normalized := _normalize(entry)) is not None:
            servers[target] = normalized
    return servers


async def _servers(request: Request, session: Session) -> dict[str, dict[str, Any]]:
    state = request.app.state
    key = f"gw:{session.sid}"
    try:
        cached = await state.store.get(key)
    except StoreUnavailable:
        cached = None
    if cached:
        try:
            servers = json.loads(cached)
        except ValueError:
            servers = None
        if isinstance(servers, dict):
            return servers
    cms: CmsClient = state.cms
    raw = await cms.call_json("GET", SERVERS_ACTION, session=session)
    check_result(raw)
    servers = _normalize_servers(raw)
    try:
        await state.store.set(key, json.dumps(servers), state.settings.servers_cache_ttl_seconds)
    except StoreUnavailable:
        pass
    return servers


async def resolve_base_url(request: Request, session: Session, target: str) -> str:
    """URL base del servidor C++; el host sale de la respuesta del CMS y se valida (anti-SSRF)."""
    settings = request.app.state.settings
    entry = (await _servers(request, session)).get(target)
    if entry is None:
        raise _invalid()
    allowed = settings.gw_allowed_hosts
    if settings.cms_host in entry["hosts"]:
        host = settings.cms_host
    else:
        host = next((h for h in entry["hosts"] if h in allowed), None)
    if host is None or host not in allowed:
        raise AppError(502, "gateway_host_not_allowed", "Servidor de comandos no permitido.")
    port = entry["port"]
    if settings.cms_gw_scheme == "https":
        port = settings.https_port_map.get(port, port)
    return f"{settings.cms_gw_scheme}://{host}:{port}"
