#!/usr/bin/env python3
"""Capture the Orchard tutorials from released workers using stock DuckDB 2.0.1.

uv run --no-project --python 3.12 --with duckdb==2.0.1 python scripts/articles/capture-orchard-workers.py
"""
import argparse
from datetime import datetime, timezone
import json
from pathlib import Path
import sys

import duckdb

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts/vgi-workers"))
from runtime_policy import require_engine, require_worker_protocol, use_github_auth

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--only", choices=["rdap", "sitemap", "dmarc"])
args = parser.parse_args()
use_github_auth()
for name in [args.only] if args.only else ["rdap", "sitemap", "dmarc"]:
    path = ROOT / "src/data/orchard-tutorials" / f"{name}.json"
    recipe = json.loads(path.read_text())
    with duckdb.connect() as con:
        require_engine(con)
        con.execute(recipe["attach"])
        location = f"github-auto://Query-farm/vgi-{name}@{recipe['release']}"
        protocol = require_worker_protocol(con, location)
        con.execute(recipe["setup"])
        captured = datetime.now(timezone.utc).isoformat()
        for query in recipe["queries"]:
            result = con.execute(query["sql"])
            rows = json.loads(json.dumps(result.fetchall(), default=str))
            if "expected" in query:
                assert rows == query["expected"], (name, query["id"], rows)
            elif name == "rdap":
                assert len(rows) == 3 and rows[0][4] is None and rows[1][4] is None
                assert rows[2][4] == "invalid_query", rows
            query["result"] = {
                "columns": [d[0] for d in result.description],
                "types": [str(d[1]) for d in result.description],
                "rows": rows, "more": False, "captured_at": captured,
                "capturedAt": captured, "engine_version": duckdb.__version__,
                "protocol_version": protocol, "release_tag": recipe["release"],
            }
        recipe["verified"] = {"engine": "stock DuckDB", "version": duckdb.__version__,
                              "protocol": protocol, "location": location, "captured_at": captured}
    path.write_text(json.dumps(recipe, indent=2, ensure_ascii=False) + "\n")
    downloads = ROOT / "public/media/tutorials" / recipe["slug"]
    downloads.mkdir(parents=True, exist_ok=True)
    statements = [recipe["attach"], recipe["setup"], *[q["sql"] for q in recipe["queries"]]]
    (downloads / "audit.sql").write_text("\n\n".join(statements) + "\n")
    (downloads / "evidence.json").write_text(json.dumps(recipe, indent=2, ensure_ascii=False) + "\n")
    print(f"{name}: {len(recipe['queries'])} queries verified against {location}", flush=True)
