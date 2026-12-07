"""Read and write the Orchard worker catalog: one JSON file per worker.

``src/data/vgi-workers/catalog/<repo>.json`` holds one worker record each, and
``catalog/_meta.json`` holds ``generated_at``. One file per worker keeps every
file well under GitHub's 100 MB limit (vgi-aws alone is ~70 MB) and makes data
diffs per worker. The website assembles the directory with import.meta.glob
(src/data/vgi-workers/index.ts); Node scripts use catalog-store.mjs.

A worker whose record is over SPLIT_OVER bytes (vgi-aws: ~70 MB in 418 schemas) is
written as a directory instead, so no single file nears GitHub's 50 MB warning:
``catalog/<repo>/_worker.json`` holds the record without ``schemas`` plus
``schema_files``, the ordered list of ``catalog/<repo>/<file>``, one schema each.
Readers reassemble it, so callers always see whole records.

Every function also accepts a legacy single ``{generated_at, workers}`` JSON
file, so ``--catalog``/``--out`` flags given a ``.json`` path keep working.
"""
from __future__ import annotations

import json
import re
import shutil
from pathlib import Path
from typing import Any

CATALOG_DIR = Path(__file__).resolve().parent.parent.parent / "src" / "data" / "vgi-workers" / "catalog"
META = "_meta.json"
WORKER = "_worker.json"
SPLIT_OVER = 20 * 1024 * 1024


def _dump(obj: Any) -> str:
    return json.dumps(obj, indent=1, ensure_ascii=False) + "\n"


def _schema_file(i: int, name: str) -> str:
    # Index-prefixed so names that differ only by case or punctuation can't collide.
    return f"{i:04d}-{re.sub(r'[^A-Za-z0-9_.-]', '_', name)[:80]}.json"


def read_worker(d: Path) -> dict[str, Any]:
    """Reassemble a worker written as a directory (see the module docstring)."""
    w = json.loads((d / WORKER).read_text())
    w["schemas"] = [json.loads((d / f).read_text()) for f in w.pop("schema_files")]
    return w


def read_catalog(path: Path | str = CATALOG_DIR) -> dict[str, Any]:
    """Return ``{"generated_at": ..., "workers": [...]}`` with workers sorted by repo."""
    path = Path(path)
    if path.suffix == ".json" and path.is_file():
        return json.loads(path.read_text())
    meta = path / META
    generated_at = json.loads(meta.read_text()).get("generated_at", "") if meta.exists() else ""
    workers = [json.loads(f.read_text()) for f in sorted(path.glob("*.json")) if f.name != META]
    workers += [read_worker(d) for d in sorted(path.iterdir()) if (d / WORKER).is_file()]
    return {"generated_at": generated_at, "workers": sorted(workers, key=lambda w: w["repo"])}


def _write_if_changed(f: Path, text: str) -> None:
    if not f.exists() or f.read_text() != text:
        f.write_text(text)


def write_worker(path: Path, w: dict[str, Any]) -> None:
    """Write one worker as <repo>.json, or as a <repo>/ directory above SPLIT_OVER bytes."""
    text = _dump(w)
    single, folder = path / f"{w['repo']}.json", path / w["repo"]
    if len(text.encode()) <= SPLIT_OVER:
        if folder.is_dir():
            shutil.rmtree(folder)
        _write_if_changed(single, text)
        return
    single.unlink(missing_ok=True)
    folder.mkdir(exist_ok=True)
    files = [_schema_file(i, s["name"]) for i, s in enumerate(w["schemas"])]
    for f, schema in zip(files, w["schemas"]):
        _write_if_changed(folder / f, _dump(schema))
    for f in folder.glob("*.json"):
        if f.name != WORKER and f.name not in files:
            f.unlink()
    rest = {k: v for k, v in w.items() if k != "schemas"}
    _write_if_changed(folder / WORKER, _dump({**rest, "schema_files": files}))


def write_catalog(doc: dict[str, Any], path: Path | str = CATALOG_DIR) -> None:
    """Write every worker to its own file and remove files of workers no longer present."""
    path = Path(path)
    if path.suffix == ".json":
        path.write_text(_dump(doc))  # legacy single file, order as given
        return
    path.mkdir(parents=True, exist_ok=True)
    keep = {w["repo"] for w in doc["workers"]}
    for w in doc["workers"]:
        write_worker(path, w)
    for f in path.glob("*.json"):
        if f.name != META and f.stem not in keep:
            f.unlink()
    for d in path.iterdir():
        if (d / WORKER).is_file() and d.name not in keep:
            shutil.rmtree(d)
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
        write_worker(path, w)
    if generated_at:
        (path / META).write_text(_dump({"generated_at": generated_at}))
