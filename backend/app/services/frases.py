import json
import random
from pathlib import Path
from typing import Any

FRASES_PATH = Path(__file__).resolve().parent.parent.parent / "frases.json"


def _load_raw() -> dict[str, Any]:
    with open(FRASES_PATH, encoding="utf-8") as f:
        return json.load(f)


def _load_frases() -> dict[str, Any]:
    data = _load_raw()
    return {k: v for k, v in data.items() if not k.startswith("_")}


def save_frases(data: dict[str, Any]) -> None:
    current = _load_raw()
    meta = {k: v for k, v in current.items() if k.startswith("_")}
    merged = {**meta, **{k: v for k, v in data.items() if not k.startswith("_")}}
    with open(FRASES_PATH, "w", encoding="utf-8") as f:
        json.dump(merged, f, ensure_ascii=False, indent=2)
        f.write("\n")


def get_frases_for_edit() -> dict[str, Any]:
    return _load_frases()


def _format_frase(template: str, **kwargs: str | int) -> str:
    result = template
    for key, value in kwargs.items():
        result = result.replace("{" + key + "}", str(value))
    return result


def frase_random(categoria: str, **kwargs: str | int) -> str:
    data = _load_frases()
    pool = data.get(categoria, [])
    if isinstance(pool, dict):
        tipo = kwargs.pop("tipo", "")
        pool = pool.get(str(tipo), list(pool.values())[0] if pool else [])
    if not pool:
        return "Cooler updated."
    template = random.choice(pool)
    return _format_frase(template, **kwargs)


def frase_shame_critical(**kwargs: str | int) -> str:
    data = _load_frases()
    pool = data.get("shame_critical", data.get("diesel", []))
    if not pool:
        return frase_random("shame", **kwargs)
    return _format_frase(random.choice(pool), **kwargs)


def frase_diesel(**kwargs: str | int) -> str:
    """Alias for backward compatibility."""
    return frase_shame_critical(**kwargs)


def banner_del_dia(**kwargs: str | int) -> str:
    return frase_random("banner", **kwargs)
