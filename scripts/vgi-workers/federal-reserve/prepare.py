#!/usr/bin/env python3
"""Stage local Federal Reserve workers through Orchard's real dump adapter.

This does not change the live catalog, publish repositories, or assert releases.
Run each worker's make export-catalog before running this script.
"""
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
import sys

HERE = Path(__file__).resolve().parent
SITE = HERE.parents[2]
sys.path.insert(0, str(HERE.parent))
from harvest import from_dump, merge_worker

REPOSITORIES = ["vgi-nyfed", "vgi-philadelphia-fed", "vgi-fed-research", "vgi-fed-payments"]
records = []
evidence = []
for repo in REPOSITORIES:
    root = SITE.parent / repo
    path = root / "validation/catalog.json"
    raw = path.read_bytes()
    dump = json.loads(raw)
    if not dump.get("verified") or dump.get("status") != "ok":
        raise ValueError(f"{repo}: missing successful local verification")
    lint = dump["lint"]
    if lint.get("score") != 100 or any(lint.get("counts", {}).values()):
        raise ValueError(f"{repo}: metadata must have score 100 and no findings")
    measured = dump.get("protocol_measurement") or {}
    protocols = [row for row in measured.get("rows", []) if row[0] == "vgi.v3"]
    if protocols != [["vgi.v3", dump["environment"].get("protocol_version")]]:
        raise ValueError(f"{repo}: missing measured protocol evidence")
    catalog = from_dump(dump)  # Enforces Orchard's engine/protocol requirements.
    catalog["method"] = "local"
    catalog["run_command"] = dump["location"]
    manifest = json.loads((root / "vgi-worker.json").read_text())
    package = json.loads((root / "package.json").read_text())
    github_shape = {
        "repo": repo, "catalog": manifest["catalog"], "language": "TypeScript",
        "description": package["description"], "readme": (root / "README.md").read_text(),
        "release": None, "workflows": [],
    }
    record = merge_worker(github_shape, catalog, {}, {"method": "local"})
    record["run"]["location_example"] = dump["location"]
    record.update({"cloudflare": None, "demo": False})
    records.append(record)
    evidence.append({
        "repo": repo, "catalog_dump": str(path.relative_to(SITE.parent)),
        "catalog_sha256": hashlib.sha256(raw).hexdigest(),
        "runtime": dump["environment"], "validation_mode": "synthetic fixtures",
        "live_report": str((root / "validation/live-duckdb.json").relative_to(SITE.parent)),
        "intended_repository_url": record["repo_url"],
    })

document = {
    "generated_at": datetime.now(timezone.utc).isoformat(),
    "status": "local-preparation-only",
    "publication_required": True,
    "workers": records, "evidence": evidence,
}
(HERE / "catalog.local.json").write_text(json.dumps(document, indent=2) + "\n")
print(f"Staged {len(records)} local records; public catalog untouched")
