import json
from typing import Any

from app.core.errors import AppError

MODES = ("form", "json", "json-field")
MAX_DEPTH = 8
MAX_PAIRS = 2000
Params = list[tuple[str, str]]


def parse_encoding(header: str | None, default: str) -> str:
    if header is None:
        return default
    mode = header.strip().lower()
    if mode not in MODES:
        raise AppError(400, "invalid_body_encoding", "X-Body-Encoding inválido.")
    return mode


def _scalar(value: Any) -> str:
    if isinstance(value, bool):
        return "true" if value else "false"
    return str(value)


def _walk(prefix: str, value: Any, out: Params, depth: int) -> None:
    if depth > MAX_DEPTH or len(out) > MAX_PAIRS:
        raise AppError(400, "invalid_body", "JSON demasiado complejo.")
    if value is None:
        return
    if isinstance(value, dict):
        for key, item in value.items():
            _walk(f"{prefix}.{key}" if prefix else str(key), item, out, depth + 1)
    elif isinstance(value, list):
        if all(not isinstance(i, dict | list) for i in value):
            out.extend((prefix, _scalar(i)) for i in value if i is not None)
        else:
            for index, item in enumerate(value):
                _walk(f"{prefix}[{index}]", item, out, depth + 1)
    else:
        out.append((prefix, _scalar(value)))


def flatten_form(body: Any) -> Params:
    """Convención Struts del CMS: `a.b=1`, listas simples repetidas, `items[0].x=1`."""
    if not isinstance(body, dict):
        raise AppError(400, "invalid_body", "El modo form requiere un objeto JSON.")
    out: Params = []
    _walk("", body, out, 0)
    return out


def encode_json_body(body: Any, mode: str) -> tuple[Params | None, Any]:
    """Devuelve (data, json_body) para `CmsClient.send_url` según el modo pedido."""
    if mode == "json":
        return None, body
    if mode == "json-field":
        return [("json", json.dumps(body, separators=(",", ":"), ensure_ascii=False))], None
    return flatten_form(body), None
