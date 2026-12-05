import re
from pathlib import Path

from app.config import REST_PREFIX_RE

_FILE = Path(__file__).with_name("allowed_rest_prefixes.txt")
REST_PATH_RE = re.compile(
    r"[A-Za-z][A-Za-z0-9_-]*(/[A-Za-z0-9_]+)*(/[A-Za-z0-9_]+(\.action)?)"
)


def load_allowed_rest_prefixes(extra: list[str]) -> frozenset[str]:
    names = {line.strip() for line in _FILE.read_text().splitlines() if line.strip()}
    names.update(extra)
    invalid = [n for n in names if not REST_PREFIX_RE.fullmatch(n)]
    if invalid:
        raise ValueError(f"allowed_rest_prefixes con nombres inválidos: {invalid[:3]}")
    return frozenset(names)
