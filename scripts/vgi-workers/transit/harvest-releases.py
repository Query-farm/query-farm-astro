#!/usr/bin/env python3
"""Verify the four public releases and merge only their Orchard records.

Run with uv --with haybarn==2.0.1rc3 --with 'vgi-lint-check>=2,<3'.
The released executable is resolved by github-auto, never from a sibling checkout.
"""
import concurrent.futures
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import urllib.request

import haybarn

HERE = Path(__file__).resolve().parent
SITE = HERE.parents[2]
sys.path.insert(0, str(HERE.parent))
from harvest import apply_listing_facets, build_plan_entry, fetch_github, from_dump, merge_worker
from runtime_policy import require_engine, require_worker_protocol

CATALOGS = {
    "vgi-gtfs": "gtfs",
    "vgi-mta": "mta",
    "vgi-metro-north": "metro_north",
    "vgi-njtransit": "njtransit",
}
WORK = SITE / ".cache/transit-publication"
WORK.mkdir(parents=True, exist_ok=True)


def verify(repo):
    github = fetch_github({"repo": repo, "catalog": CATALOGS[repo], "language": "TypeScript"})
    release = github.get("release")
    if github.get("visibility") != "public" or not release or release["tag"] != "v0.1.0":
        raise RuntimeError(f"{repo}: expected public v0.1.0 release")
    platforms = {a["platform"] for a in release["assets"]}
    if not {"linux_amd64", "linux_arm64", "osx_arm64", "windows_amd64"} <= platforms:
        raise RuntimeError(f"{repo}: missing release platforms: {platforms}")
    location = f"github-auto://Query-farm/{repo}@{release['tag']}"
    path = WORK / f"{repo}.json"
    # Agent coverage uses grader SQL intentionally kept out of runtime metadata.
    # Fetch the published tag's sidecar and lint policy, never local checkout files.
    policy = WORK / repo
    policy.mkdir(exist_ok=True)
    for filename in ["vgi-lint.toml", "vgi-agent-tests.yaml"]:
        url = f"https://raw.githubusercontent.com/Query-farm/{repo}/{release['tag']}/{filename}"
        with urllib.request.urlopen(url, timeout=60) as response:
            (policy / filename).write_bytes(response.read())
    subprocess.run(["vgi-lint", "dump", location, "--config", str(policy / "vgi-lint.toml"),
                    "--output", str(path)], check=True, cwd=policy)
    with haybarn.connect() as con:
        con.execute("INSTALL vgi FROM community; LOAD vgi")
        require_engine(con)
        protocol = require_worker_protocol(con, location)
    dump = json.loads(path.read_text())
    dump["environment"]["protocol_version"] = protocol
    counts = dump["lint"].get("counts", {})
    if not dump.get("verified") or counts.get("error", 0) or counts.get("warning", 0):
        raise RuntimeError(f"{repo}: released catalog verification failed")
    path.write_text(json.dumps(dump, indent=2) + "\n")
    record = merge_worker(github, from_dump(dump), {}, build_plan_entry(github))
    assert record["run"]["location_example"] == location
    return record, {
        "repo": repo,
        "release": f"https://github.com/Query-farm/{repo}/releases/tag/{release['tag']}",
        "location": location,
        "dump_sha256": hashlib.sha256(path.read_bytes()).hexdigest(),
        "environment": dump["environment"],
        "verification": dump["verify"],
        "lint": dump["lint"],
    }


with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
    verified = list(pool.map(verify, CATALOGS))
records = [record for record, _ in verified]
apply_listing_facets(records, HERE.parent / "inventory.toml")
target = SITE / "src/data/vgi-workers/catalog.generated.json"
document = json.loads(target.read_text())
workers = {w["repo"]: w for w in document["workers"]}
workers.update({w["repo"]: w for w in records})
document["workers"] = [workers[key] for key in sorted(workers)]
document["generated_at"] = datetime.now(timezone.utc).isoformat()
target.write_text(json.dumps(document, indent=1, ensure_ascii=False) + "\n")
evidence_path = HERE / "publication.json"
evidence = json.loads(evidence_path.read_text()) if evidence_path.exists() else {}
evidence["release_verification"] = [item for _, item in verified]
evidence_path.write_text(json.dumps(evidence, indent=2) + "\n")
print("Verified and merged four released workers; unrelated Orchard records preserved")
