from pathlib import Path

from app.config import ACTION_RE

_FILE = Path(__file__).with_name("allowed_actions.txt")


def load_allowed_actions(extra: list[str]) -> frozenset[str]:
    names = {line.strip() for line in _FILE.read_text().splitlines() if line.strip()}
    names.update(extra)
    invalid = [n for n in names if not ACTION_RE.fullmatch(n)]
    if invalid:
        raise ValueError(f"allowed_actions con nombres inválidos: {invalid[:3]}")
    return frozenset(names)
