#!/usr/bin/env python3
"""Verify and stage the local Attio worker using Orchard's catalog adapter.

No live CRM credentials are used. Only this staging directory is written.
The public catalog requires verification of the eventual published release.
"""
from datetime import datetime, timezone
import argparse
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys

import haybarn
from vgi_lint_check.config import load_config
from vgi_lint_check.dump import dump_worker

HERE = Path(__file__).resolve().parent
SITE = HERE.parents[2]
sys.path.insert(0, str(HERE.parent))
from harvest import from_dump, merge_worker
from runtime_policy import require_engine, require_worker_protocol


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--worker", type=Path, default=SITE.parent / "vgi-attio")
    args = parser.parse_args()
    root = args.worker.resolve()
    location = str(root / "bin/vgi-attio-worker")
    for key in ("ATTIO_API_TOKEN", "ATTIO_API_URL", "MOCK_API_FAULTS", "MOCK_API_TOKEN"):
        os.environ.pop(key, None)

    with haybarn.connect() as con:
        con.execute("INSTALL vgi FROM community; LOAD vgi")
        require_engine(con)
        protocol = require_worker_protocol(con, location)

    config = load_config(root / "vgi-lint.toml")
    config.execute = False
    config.execute_concurrency = 1
    dump = dump_worker(location, alias="attio", catalog_name="attio",
                       config=config, install=False, spatial=False, verify=True)
    dump["environment"]["protocol_version"] = protocol
    if dump.get("status") != "ok" or not dump.get("verified"):
        raise RuntimeError(f"Catalog verification failed: {dump.get('verify')}")

    # The public reference uses the credential-free catalog. Fixture-specific
    # custom fields must never be presented as everybody's Attio workspace.
    mock = subprocess.Popen([sys.executable, str(root / "test/mock_api/server.py")],
                            stdout=subprocess.PIPE, text=True)
    try:
        startup = mock.stdout.readline().strip()
        if not startup.startswith("PORT:"):
            raise RuntimeError("Attio fixture failed to start")
        api_url = f"http://127.0.0.1:{int(startup[5:])}/v2"
        quote = lambda text: "'" + str(text).replace("'", "''") + "'"
        with haybarn.connect() as con:
            con.execute("LOAD vgi")
            con.execute(f"ATTACH 'attio' (TYPE vgi, LOCATION {quote(location)}, "
                        f"TOKEN 'test-token', API_URL {quote(api_url)})")
            showcase = json.loads((SITE / "src/data/vgi-workers/showcase.json").read_text())["attio"]
            rows = con.execute(showcase["sql"]).fetchall()
            if len(rows) != 3:
                raise RuntimeError("Expected three fixture person/company relationships")
            con.execute("INSERT INTO attio.objects.companies (name) VALUES ('Orchard fixture check')")
            con.execute("UPDATE attio.objects.companies SET name='Orchard fixture updated' WHERE name='Orchard fixture check'")
            count = con.execute("SELECT count(*) FROM attio.objects.companies WHERE name='Orchard fixture updated'").fetchone()[0]
            if count != 1:
                raise RuntimeError("Fixture SQL write readback failed")
            con.execute("DELETE FROM attio.objects.companies WHERE name='Orchard fixture updated'")
            if con.execute("SELECT count(*) FROM attio.objects.companies").fetchone()[0] != 25:
                raise RuntimeError("Fixture SQL delete readback failed")
    finally:
        mock.terminate()
        try:
            mock.wait(timeout=5)
        except subprocess.TimeoutExpired:
            mock.kill()
            mock.wait()

    catalog = from_dump(dump)
    catalog.update(method="local", run_command=location)
    github_shape = {
        "repo": "vgi-attio", "catalog": "attio", "language": "TypeScript",
        "description": json.loads((root / "package.json").read_text())["description"],
        "readme": (root / "README.md").read_text(), "release": None, "workflows": [],
    }
    worker = merge_worker(github_shape, catalog, {}, {"method": "local"})
    worker.update(cloudflare=None, demo=False)
    worker["run"]["location_example"] = location
    raw = json.dumps(dump, indent=2, default=str) + "\n"
    (HERE / "dump.local.json").write_text(raw)
    staged = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "status": "local-preparation-only", "publication_required": True,
        "workers": [worker],
        "evidence": {
            "catalog_dump": "dump.local.json",
            "catalog_sha256": hashlib.sha256(raw.encode()).hexdigest(),
            "runtime": dump["environment"],
            "catalog_credentials": "none; workspace tables are discovered on authenticated ATTACH",
            "fixture_checks": ["showcase relationship join", "SQL INSERT", "SQL UPDATE and readback", "SQL DELETE and readback"],
            "intended_repository_url": worker["repo_url"],
        },
    }
    (HERE / "catalog.local.json").write_text(json.dumps(staged, indent=2) + "\n")
    print(f"Attio staged: engine {dump['environment']['engine_version']}, protocol {protocol}; fixture SQL passed")


if __name__ == "__main__":
    main()
