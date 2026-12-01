"""Runtime contract shared by Orchard's catalog and example generators."""
import re
import os
import subprocess

ENGINE_VERSION = "2.0.1"
PROTOCOL_VERSION = "3.4"


def use_github_auth():
    """Let the release resolver reuse gh authentication without logging credentials."""
    if os.environ.get("GITHUB_TOKEN") or os.environ.get("GH_TOKEN"):
        return
    try:
        auth = subprocess.run(["gh", "auth", "token"], capture_output=True, text=True)
    except FileNotFoundError:
        return
    if auth.returncode == 0:
        os.environ["GH_TOKEN"] = auth.stdout.strip()


def require_engine(con):
    version = str(con.sql("SELECT version()").fetchall()[0][0]).removeprefix("v")
    if version != ENGINE_VERSION:
        raise RuntimeError(f"Orchard requires engine {ENGINE_VERSION}, got {version}")
    return version


def require_protocol_version(version):
    if not isinstance(version, str) or not re.fullmatch(r"3\.4(?:\.\d+)?", version):
        raise RuntimeError(f"Orchard requires VGI protocol {PROTOCOL_VERSION}, got {version!r}")
    return version


def require_worker_protocol(con, location):
    rows = con.sql(
        "SELECT protocol_version FROM vgi_protocols(?) WHERE protocol_name = 'vgi.v3'",
        params=[location],
    ).fetchall()
    if len(rows) != 1:
        raise RuntimeError("Worker must advertise exactly one vgi.v3 protocol")
    return require_protocol_version(rows[0][0])
