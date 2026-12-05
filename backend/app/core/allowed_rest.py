import re
from pathlib import Path

from app.config import REST_PREFIX_RE

_FILE = Path(__file__).with_name("allowed_rest_prefixes.txt")
REST_PATH_RE = re.compile(
    r"[A-Za-z][A-Za-z0-9_-]*(/[A-Za-z0-9_]+)*(/[A-Za-z0-9_]+(\.action)?)"
)
# Ruta exacta de la lista permitida (puede empezar por dígito, p. ej. «808gps/…»).
EXACT_PATH_RE = re.compile(r"[A-Za-z0-9][A-Za-z0-9_-]*(/[A-Za-z0-9_]+)*/[A-Za-z0-9_]+(\.action)?")


def load_allowed_rest_prefixes(extra: list[str]) -> frozenset[str]:
    names = {line.strip() for line in _FILE.read_text().splitlines() if line.strip()}
    names.update(extra)
    # Una entrada es un prefijo (primer segmento) o, si lleva «/», una ruta exacta permitida.
    def valid(n: str) -> bool:
        return bool((EXACT_PATH_RE if "/" in n else REST_PREFIX_RE).fullmatch(n))

    invalid = [n for n in names if not valid(n)]
    if invalid:
        raise ValueError(f"allowed_rest_prefixes con nombres inválidos: {invalid[:3]}")
    return frozenset(names)
