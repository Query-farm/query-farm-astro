"""Read and write the Orchard worker catalog: one JSON file per worker.

``src/data/vgi-workers/catalog/<repo>.json`` holds one worker record each, and
``catalog/_meta.json`` holds ``generated_at``. One file per worker keeps every
file well under GitHub's 100 MB limit (vgi-aws alone is ~70 MB) and makes data
diffs per worker. The website assembles the directory with import.meta.glob
(src/data/vgi-workers/index.ts); Node scripts use catalog-store.mjs.

Every function also accepts a legacy single ``{generated_at, workers}`` JSON
file, so ``--catalog``/``--out`` flags given a ``.json`` path keep working.
"""
from __future__ import annotations

import json
from pathlib import Path
from typing import Any

CATALOG_DIR = Path(__file__).resolve().parent.parent.parent / "src" / "data" / "vgi-workers" / "catalog"
META = "_meta.json"


def _dump(obj: Any) -> str:
    return json.dumps(obj, indent=1, ensure_ascii=False) + "\n"


def read_catalog(path: Path | str = CATALOG_DIR) -> dict[str, Any]:
    """Return ``{"generated_at": ..., "workers": [...]}`` with workers sorted by repo."""
    path = Path(path)
    if path.suffix == ".json" and path.is_file():
        return json.loads(path.read_text())
    meta = path / META
    generated_at = json.loads(meta.read_text()).get("generated_at", "") if meta.exists() else ""
    workers = [json.loads(f.read_text()) for f in sorted(path.glob("*.json")) if f.name != META]
    return {"generated_at": generated_at, "workers": sorted(workers, key=lambda w: w["repo"])}


def write_catalog(doc: dict[str, Any], path: Path | str = CATALOG_DIR) -> None:
    """Write every worker to its own file and remove files of workers no longer present."""
    path = Path(path)
    if path.suffix == ".json":
        path.write_text(_dump(doc))  # legacy single file, order as given
        return
    path.mkdir(parents=True, exist_ok=True)
    keep = set()
    for w in doc["workers"]:
        name = f"{w['repo']}.json"
        keep.add(name)
        f = path / name
        text = _dump(w)
        if not f.exists() or f.read_text() != text:
            f.write_text(text)
    for f in path.glob("*.json"):
        if f.name != META and f.name not in keep:
            f.unlink()
    (path / META).write_text(_dump({"generated_at": doc.get("generated_at", "")}))


def upsert_workers(records: list[dict[str, Any]], path: Path | str = CATALOG_DIR, *, generated_at: str | None = None) -> None:
    """Add or replace these workers, leaving every other worker's file untouched."""
    path = Path(path)
    if path.suffix == ".json":
        doc = read_catalog(path)
        by = {w["repo"]: w for w in doc["workers"]}
        by.update({w["repo"]: w for w in records})
        doc["workers"] = list(by.values())
        if generated_at:
            doc["generated_at"] = generated_at
        write_catalog(doc, path)
        return
    path.mkdir(parents=True, exist_ok=True)
    for w in records:
        (path / f"{w['repo']}.json").write_text(_dump(w))
    if generated_at:
        (path / META).write_text(_dump({"generated_at": generated_at}))
