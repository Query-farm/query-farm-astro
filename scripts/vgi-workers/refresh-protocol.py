#!/usr/bin/env python3
"""Reverify the current GitHub releases with engine 2.0.1 and VGI protocol 3.4.

First run harvest.py github --existing-only --work DIR. Then run this script
in a Python environment containing haybarn==2.0.1rc3 and vgi-lint-check.
It writes DIR/dumps for harvest.py merge --dumps DIR/dumps --work DIR.
Each worker has its own process, temporary working directory and timeout.
No older protocol is accepted, including when resuming a previous run.
"""
from __future__ import annotations

import argparse
import concurrent.futures
import json
import os
import signal
import subprocess
import sys
import tempfile
import urllib.request
import urllib.error
from pathlib import Path

from harvest import user_location
from runtime_policy import require_engine, require_worker_protocol, require_protocol_version, use_github_auth


def download(url, path):
    if not path.exists():
        request = urllib.request.Request(url, headers={"User-Agent": "orchard-catalog-refresh"})
        with urllib.request.urlopen(request, timeout=90) as response:
            path.write_bytes(response.read())
    return path


def release_policy(g, work):
    """Use the published tag's lint policy and private grader sidecar."""
    from vgi_lint_check.config import load_config

    policy = work / "policies" / g["repo"] / g["release"]["tag"]
    policy.mkdir(parents=True, exist_ok=True)
    base = f"https://raw.githubusercontent.com/Query-farm/{g['repo']}/{g['release']['tag']}/"

    def fetch(name):
        target = (policy / name).resolve()
        if not target.is_relative_to(policy.resolve()):
            raise ValueError("Published grader path must stay inside its repository")
        target.parent.mkdir(parents=True, exist_ok=True)
        try:
            return download(base + name, target)
        except urllib.error.HTTPError as error:
            if error.code != 404:
                raise
            return None

    config = fetch("vgi-lint.toml") or fetch("pyproject.toml")
    fetch("vgi-agent-tests.yaml")
    if config is None:
        config = policy / "vgi-lint.toml"
        config.write_text("")
    cfg = load_config(config)
    if cfg.agent_tasks_file:
        grader = Path(cfg.agent_tasks_file).resolve()
        if not grader.is_relative_to(policy.resolve()):
            raise ValueError("Published grader path must stay inside its repository")
        if not grader.exists():
            fetch(grader.relative_to(policy.resolve()).as_posix())
    return cfg


def refresh_one(g, work):
    import haybarn
    from vgi_lint_check.dump import dump_worker

    use_github_auth()

    assets = work / "assets"
    assets.mkdir(exist_ok=True)
    location, jar_url = user_location(g)
    if jar_url:
        download(jar_url, assets / jar_url.rsplit("/", 1)[1])
        location = location.replace("{jar_dir}", str(assets))
    options = {}
    if g.get("sample_database"):
        options["database"] = g["sample_database"]
    if g.get("fixture_plugin"):
        import platform
        system = {"Darwin": "darwin", "Linux": "linux"}[platform.system()]
        arch = {"arm64": "arm64", "aarch64": "arm64", "x86_64": "amd64"}[platform.machine()]
        name = f"{g['fixture_plugin']}-{system}_{arch}"
        asset = next(a for a in g["release"]["assets"] if a["name"] == name)
        plugin = download(asset["url"], assets / f"{g['repo']}-{g['release']['tag']}-{name}")
        plugin.chmod(0o755)
        options["plugins"] = f"fixture={plugin}"
    config = release_policy(g, work)
    config.execute = False
    config.execute_timeout = 60
    config.execute_concurrency = 1
    config.attach_options = options
    with tempfile.TemporaryDirectory(prefix="orchard-refresh-") as directory:
        os.chdir(directory)
        con = haybarn.connect()
        try:
            con.sql("LOAD vgi")
            require_engine(con)
            protocol = require_worker_protocol(con, location)
        finally:
            con.close()
        doc = dump_worker(
            location, alias=g["catalog"], catalog_name=g["catalog"],
            install=False, spatial=True, verify=True,
            config=config,
        )
        doc["environment"]["protocol_version"] = protocol
        doc["release_tag"] = g["release"]["tag"]
        return doc


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--work", required=True)
    parser.add_argument("--jobs", type=int, default=6)
    parser.add_argument("--timeout", type=int, default=180)
    parser.add_argument("--only", help="Comma-separated repository names")
    parser.add_argument("--resume", action="store_true")
    parser.add_argument("--summary", default="refresh-summary.json", help="Summary filename within the work directory")
    parser.add_argument("--one", help=argparse.SUPPRESS)
    args = parser.parse_args()
    work = Path(args.work).resolve()
    dumps = work / "dumps"
    dumps.mkdir(exist_ok=True)
    github = json.loads((work / "github.json").read_text())
    if args.one:
        g = next(g for g in github if g["repo"] == args.one)
        try:
            doc = refresh_one(g, work)
        except Exception as error:
            doc = {"status": "failed", "verified": False, "error": f"{type(error).__name__}: {error}"[:1500]}
        (dumps / f"{g['repo']}.json").write_text(json.dumps(doc, indent=1, default=str))
        return

    import haybarn
    con = haybarn.connect()
    require_engine(con)
    con.sql("INSTALL vgi FROM community; INSTALL spatial")
    con.close()
    wanted = set(args.only.split(",")) if args.only else None
    jobs = [g for g in github if wanted is None or g["repo"] in wanted]

    def run(g):
        repo = g["repo"]
        path = dumps / f"{repo}.json"
        if args.resume and path.exists():
            previous = json.loads(path.read_text())
            try:
                require_protocol_version(previous.get("environment", {}).get("protocol_version"))
                if previous.get("verified") and previous.get("release_tag") == g["release"]["tag"]:
                    return repo, previous
            except RuntimeError:
                pass
        path.unlink(missing_ok=True)
        command = [sys.executable, str(Path(__file__).resolve()), "--work", str(work), "--one", repo]
        with (work / f"{repo}.log").open("w") as log:
            process = subprocess.Popen(command, stdout=log, stderr=log, start_new_session=True)
            try:
                process.wait(timeout=args.timeout)
            except subprocess.TimeoutExpired:
                os.killpg(process.pid, signal.SIGKILL)
                process.wait()
            if not path.exists():
                path.write_text(json.dumps({"status": "failed", "verified": False,
                                            "error": f"Process exited {process.returncode}; see {log.name}"}))
        return repo, json.loads(path.read_text())

    summary = {}
    with concurrent.futures.ThreadPoolExecutor(args.jobs) as pool:
        pending = [pool.submit(run, g) for g in jobs]
        for future in concurrent.futures.as_completed(pending):
            repo, doc = future.result()
            summary[repo] = {"status": doc.get("status"), "verified": doc.get("verified"),
                             "protocol": doc.get("environment", {}).get("protocol_version"),
                             "error": doc.get("error"), "verify": doc.get("verify")}
            print(repo, "verified" if doc.get("verified") else doc.get("error") or doc.get("verify", {}).get("status"), flush=True)
            (work / args.summary).write_text(json.dumps(summary, indent=1))
    if not all(v["verified"] for v in summary.values()):
        raise SystemExit(1)


if __name__ == "__main__":
    main()
