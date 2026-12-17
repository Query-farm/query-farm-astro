#!/usr/bin/env python3
"""Capture sample results for workers' example queries, for the Orchard worker pages.

The pages show a few rows under each featured example so a visitor sees what a query
returns. Those rows come from here: each worker is attached exactly as the harvest
verified it (``verification.location``, the pinned release) and its catalog examples
are run once. Nothing is typed in by hand, and pages never query anything live; they
read the cached file this writes, ``src/data/vgi-workers/results.generated.json``.

Two steps, because attaching runs on the build box:

    # workstation: pick workers, write the job file
    capture-results.py plan --repos vgi-color,vgi-nba --out job.json
    # Python environment with duckdb==2.0.1
    capture-results.py run job.json --out results.json
    # workstation: fold the results into the site's cache
    capture-results.py merge results.json

Use Python with duckdb==2.0.1 and workers advertising VGI protocol 3.4.
Credentialed examples are skipped by default;
--include-credentials checks their bindings with EXPLAIN without executing them.
--showcase-only captures the curated query. Processes are bounded by --workers.
"""

from __future__ import annotations

import argparse
import datetime as dt
import decimal
import json
import math
import multiprocessing as mp
import os
import tempfile
import time
import urllib.request
import re
import sys
from pathlib import Path
from typing import Any
from runtime_policy import require_engine, require_worker_protocol, require_protocol_version, use_github_auth
from catalog_store import CATALOG_DIR, read_catalog

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
CATALOG = CATALOG_DIR  # one JSON file per worker (catalog_store.py)
SHOWCASE = ROOT / "src" / "data" / "vgi-workers" / "showcase.json"
RESULTS = ROOT / "src" / "data" / "vgi-workers" / "results.generated.json"

MAX_ROWS = 5
MAX_CELL = 80  # characters kept per cell
MAX_EXAMPLES = 40

def example_sql(q: str) -> str:
    try:
        statements = json.loads(q)
        if isinstance(statements, list) and statements and all(isinstance(x, str) for x in statements):
            return "\n".join(x.strip().rstrip(";") + ";" for x in statements)
    except (ValueError, TypeError):
        pass
    return q


def norm_sql(q: str) -> str:
    """Same normalisation as the site's normSql (index.ts), so pages can look results up."""
    q = q.strip()
    q = re.sub(r";\s*$", "", q)
    return re.sub(r"\s+", " ", q).lower()


# --------------------------------------------------------------------------- plan


def phase_plan(args: argparse.Namespace) -> None:
    from harvest import DEFAULT_INVENTORY, load_inventory
    inventory = load_inventory(DEFAULT_INVENTORY)["include"]
    doc = read_catalog(CATALOG)
    showcase = json.loads(SHOWCASE.read_text()) if SHOWCASE.exists() else {}
    want = set(args.repos.split(","))
    jobs = []
    for w in doc["workers"]:
        if w["repo"] not in want:
            continue
        v = w.get("verification") or {}
        if not v.get("verified") or not v.get("location"):
            print(f"skip {w['repo']}: not verified", file=sys.stderr)
            continue
        pick = showcase.get(w.get("slug") or w["repo"].removeprefix("vgi-")) or {}
        needs_credentials = bool(pick.get("requiresCredentials")) if args.showcase_only else bool(v.get("needs_credentials"))
        if needs_credentials and not args.include_credentials:
            print(f"skip {w['repo']}: examples need credentials", file=sys.stderr)
            continue
        sqls = [] if args.showcase_only else [example_sql(e["sql"]) for e in (w.get("example_queries") or []) if e.get("sql")][:MAX_EXAMPLES]
        show = (showcase.get(w.get("slug") or w["repo"].removeprefix("vgi-")) or {}).get("sql")
        if show:
            sqls = [show, *sqls]  # the page's showcase query, always captured
        if not sqls:
            continue
        location = v["location"]
        # Java harvest paths refer to a build-box download; resolve the same pinned release here.
        jar = next((a for a in (w.get("release") or {}).get("assets", []) if a["name"].endswith(".jar")), None)
        opts = inventory.get(w["repo"], {})
        if w.get("example_database") and opts.get("example_paths", {}).get(opts.get("sample_database")) != w["example_database"]:
            raise SystemExit(f"{w['repo']}: fixture paths changed, refresh the catalog before capturing results")
        jobs.append({"repo": w["repo"], "catalog": w["catalog"], "location": location,
                     "release_tag": (w.get("release") or {}).get("tag"),
                     "sample_database": opts.get("sample_database"),
                     "example_paths": opts.get("example_paths", {}),
                     "sql": list(dict.fromkeys(example_sql(q) for q in sqls)),
                     "bind_only": needs_credentials, "jar": jar if location.startswith("java -jar ") else None,
                     "artifact": "chart.png" if w["slug"] == "chart" and args.showcase_only else None})
    Path(args.out).write_text(json.dumps(jobs, indent=1))
    print(f"plan: {len(jobs)} workers, {sum(len(j['sql']) for j in jobs)} queries -> {args.out}", file=sys.stderr)


# --------------------------------------------------------------------------- run


def cell(v: Any) -> str | int | float | None:
    """A JSON-safe, display-sized rendering of one value."""
    if v is None or isinstance(v, (bool, int)):
        return v
    if isinstance(v, float):
        if math.isnan(v) or math.isinf(v):  # not representable in JSON; show as DuckDB prints it
            return "NaN" if math.isnan(v) else ("inf" if v > 0 else "-inf")
        return round(v, 6)
    if isinstance(v, decimal.Decimal):
        return float(v)
    if isinstance(v, (bytes, bytearray, memoryview)):
        b = bytes(v)
        s = "\\x" + b[:24].hex() + ("…" if len(b) > 24 else "")
        return f"BLOB {len(b)} bytes: {s}"
    if isinstance(v, (dt.datetime, dt.date, dt.time)):
        return v.isoformat()
    if isinstance(v, (list, tuple, dict)):
        s = json.dumps(v, default=str, ensure_ascii=False)
    else:
        s = str(v)
    return s if len(s) <= MAX_CELL else s[: MAX_CELL - 1] + "…"


def run_chunk(job: dict[str, Any], sqls: list[str], out_path: str) -> None:
    """Attach one worker and run some of its queries; write what came back to out_path."""
    os.chdir(tempfile.mkdtemp(prefix="orchard-example-"))
    import duckdb  # noqa: PLC0415 - install duckdb==2.0.1 for this command

    if duckdb.__version__ != "2.0.1":
        raise RuntimeError(f"Capture requires DuckDB 2.0.1, got {duckdb.__version__}")

    out: dict[str, Any] = {"results": {}, "skipped": {}}

    def save() -> None:
        Path(out_path).write_text(json.dumps(out, ensure_ascii=False))

    try:
        use_github_auth()
        con = duckdb.connect()
        require_engine(con)
        extension_dir = job.get("extension_dir")
        if extension_dir:
            con.sql(f"SET extension_directory = '{extension_dir}'")
        con.sql("SET allow_extension_repositories = 'allowed'")
        con.sql("CREATE EXTENSION REPOSITORY IF NOT EXISTS query_farm WITH PREFIX 'https://duckdb-extensions.query.farm'")
        con.sql("INSTALL vgi FROM query_farm; LOAD vgi FROM query_farm")
        if any(re.search(r"\bst_\w+\s*\(", sql, re.I) for sql in sqls):
            con.sql("INSTALL spatial; LOAD spatial")
        con.sql("SET TimeZone = 'UTC'")  # captured timestamps read the same wherever this runs
        location = job["location"]
        if job.get("jar"):
            jar = job["jar"]
            local = Path(job["asset_dir"]) / jar["name"]
            if not local.exists():
                request = urllib.request.Request(jar["url"], headers={"User-Agent": "orchard-example-capture"})
                with urllib.request.urlopen(request, timeout=90) as response:
                    local.write_bytes(response.read())
            location = f"java -jar {local}"
        out["protocol_version"] = require_worker_protocol(con, location)
        sample = job.get("sample_database")
        options = ", DATABASE ?" if sample else ""
        con.execute(f"ATTACH '{job['catalog']}' AS {job['catalog']} (TYPE vgi, LOCATION ?{options})",
                    [location, sample] if sample else [location])
    except Exception as e:  # noqa: BLE001 - record and move on
        out["error"] = f"attach: {type(e).__name__}: {e}"[:400]
        save()
        return
    for sql in sqls:
        sql = example_sql(sql)
        key = norm_sql(sql)
        # Preserve the published SQL as the result key. Execute only against
        # the inventory's fixtures, never the reader's example directory.
        for fixture, path in job.get("example_paths", {}).items():
            sql = sql.replace(f"'{path}'", f"'{fixture}'")
        try:
            if job.get("bind_only"):
                statements = con.extract_statements(sql)
                if len(statements) != 1 or statements[0].type != duckdb.StatementType.SELECT:
                    out["skipped"][key] = "Credentialed example requires a single SELECT for binding-only validation"
                    save()
                    continue
                con.sql("EXPLAIN " + sql).fetchall()
                out.setdefault("bound", []).append(key)
                save()
                continue
            rel = con.sql(sql)
            if rel is None:  # a statement with no result set
                out["skipped"][key] = "no result set"
                continue
            rows = rel.limit(MAX_ROWS + 1).fetchall()
            if job.get("artifact") and rows:
                png = rows[0][0]
                if isinstance(png, bytes) and png.startswith(b"\x89PNG\r\n\x1a\n"):
                    artifact = Path(job["asset_dir"]) / job["artifact"]
                    artifact.write_bytes(png)
                    out["artifact"] = str(artifact)
            out["results"][key] = {
                "columns": rel.columns,
                "types": [str(t) for t in rel.types],
                "rows": [[cell(v) for v in r] for r in rows[:MAX_ROWS]],
                "more": len(rows) > MAX_ROWS,
                "protocol_version": out["protocol_version"],
                "engine_version": "2.0.1",
                "release_tag": job.get("release_tag"),
            }
        except Exception as e:  # noqa: BLE001
            out["skipped"][key] = f"{type(e).__name__}: {e}"[:300]
        save()  # after every query, so a timed-out chunk still keeps what it got


def phase_run(args: argparse.Namespace) -> None:
    """Run a bounded queue, with each worker split into chunks of queries."""
    jobs = json.loads(Path(args.job).read_text())
    captured_at = dt.datetime.now(dt.UTC).replace(microsecond=0).isoformat()
    tmp = Path(args.out).resolve().with_suffix(".parts")
    tmp.mkdir(exist_ok=True)
    asset_dir = Path(args.out).resolve().with_suffix(".assets")
    asset_dir.mkdir(exist_ok=True)
    pending = []
    for job in jobs:
        job["asset_dir"] = str(asset_dir)
        job["extension_dir"] = str(Path(args.extension_dir).resolve())
        for i in range(0, max(1, len(job["sql"])), args.chunk):
            pending.append((job, i))
    active = []
    workers: dict[str, Any] = {}
    while pending or active:
        while pending and len(active) < args.workers:
            job, i = pending.pop(0)
            part = tmp / f"{job['repo']}.{i}.json"
            part.unlink(missing_ok=True)
            p = mp.Process(target=run_chunk, args=(job, job["sql"][i:i + args.chunk], str(part)))
            p.start()
            active.append((job["repo"], p, part, time.monotonic()))
        for entry in active[:]:
            repo, p, part, started = entry
            timed_out = time.monotonic() - started > args.timeout * args.chunk
            if p.is_alive() and not timed_out:
                continue
            if p.is_alive():
                p.kill()
            p.join()
            w = workers.setdefault(repo, {"results": {}, "skipped": {}, "bound": []})
            if part.exists():
                d = json.loads(part.read_text())
                w["results"].update(d.get("results", {}))
                w["skipped"].update(d.get("skipped", {}))
                w["bound"].extend(d.get("bound", []))
                for key in ("error", "artifact", "protocol_version"):
                    if d.get(key): w[key] = d[key]
            if timed_out: w.setdefault("notes", []).append("a query chunk timed out")
            if p.exitcode and not timed_out: w.setdefault("notes", []).append(f"capture process exited {p.exitcode}")
            print(f"finished {repo}: {len(w['results'])} captured, {len(w['bound'])} bound, {len(w['skipped'])} skipped" + (f"; {w['error']}" if w.get('error') else ''), file=sys.stderr, flush=True)
            active.remove(entry)
        time.sleep(0.1)

    for job in jobs:
        w = workers[job["repo"]]
        w["location"] = job["location"]
        w["captured_at"] = captured_at
        w["engine"] = "duckdb 2.0.1"
        for result in w["results"].values():
            result["captured_at"] = captured_at
        print(f"{job['repo']}: {len(w['results'])} captured, {len(w['skipped'])} skipped"
              + (f", error: {w['error']}" if w.get("error") else ""), file=sys.stderr)
    Path(args.out).write_text(json.dumps({"captured_at": captured_at, "workers": workers}, indent=1,
                                         ensure_ascii=False))


# --------------------------------------------------------------------------- merge


def phase_merge(args: argparse.Namespace) -> None:
    new = json.loads(Path(args.results).read_text())
    cur = json.loads(RESULTS.read_text()) if RESULTS.exists() else {"workers": {}}
    for repo, incoming in new["workers"].items():
        if not incoming.get("results"):
            continue
        for result in incoming["results"].values():
            require_protocol_version(result.get("protocol_version"))
            if result.get("engine_version") != "2.0.1":
                raise ValueError("Orchard captures require engine 2.0.1")
        existing = cur["workers"].setdefault(repo, {"results": {}, "captured_at": incoming["captured_at"]})
        # Keep unrelated results and their original dates when capturing only a showcase.
        existing["results"].update({key: {**result, "captured_at": result.get("captured_at", incoming["captured_at"])} for key, result in incoming["results"].items()})
    cur["workers"] = dict(sorted(cur["workers"].items()))
    RESULTS.write_text(json.dumps(cur, indent=1, ensure_ascii=False, allow_nan=False) + "\n")
    print(f"merge: {len(new['workers'])} workers -> {RESULTS} ({len(cur['workers'])} total)", file=sys.stderr)


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    p = sub.add_parser("plan")
    p.add_argument("--repos", required=True, help="comma-separated repo names")
    p.add_argument("--out", required=True)
    p.add_argument("--showcase-only", action="store_true")
    p.add_argument("--include-credentials", action="store_true", help="Bind credentialed examples with EXPLAIN; never execute them")
    p.set_defaults(fn=phase_plan)
    p = sub.add_parser("run")
    p.add_argument("job")
    p.add_argument("--out", required=True)
    p.add_argument("--timeout", type=float, default=60, help="seconds per query (budget)")
    p.add_argument("--chunk", type=int, default=4, help="queries per process")
    p.add_argument("--workers", type=int, default=4, help="Maximum concurrent capture processes")
    p.add_argument("--extension-dir", default="/tmp/orchard-capture-extensions-201")
    p.set_defaults(fn=phase_run)
    p = sub.add_parser("merge")
    p.add_argument("results")
    p.set_defaults(fn=phase_merge)
    args = ap.parse_args()
    args.fn(args)


if __name__ == "__main__":
    main()
