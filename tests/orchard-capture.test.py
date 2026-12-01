"""Regression checks for partial showcase capture and credential boundaries."""
import argparse
import importlib.util
import json
import tempfile
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts/vgi-workers"))
from runtime_policy import require_protocol_version
from harvest import from_dump, user_location, run_block

spec = importlib.util.spec_from_file_location("capture", Path(__file__).resolve().parents[1] / "scripts/vgi-workers/capture-results.py")
capture = importlib.util.module_from_spec(spec)
spec.loader.exec_module(capture)


class CaptureTests(unittest.TestCase):
    def test_install_pins_follow_verified_release_instead_of_readme_examples(self):
        for current in [
            "github-auto://Query-farm/vgi-demo@v0.2.0",
            "uvx --from git+https://github.com/Query-farm/vgi-demo@v0.2.0 worker",
            "uv run --with git+https://github.com/Query-farm/vgi-demo@v0.2.0 worker.py",
            "docker://ghcr.io/query-farm/vgi-demo:0.2.0",
        ]:
            old = current.replace("0.2.0", "0.1.0")
            run = run_block("binary", old, old, current, None)
            self.assertEqual(run["location_example"], current)
            if not current.startswith("github-auto://"):
                self.assertEqual(run["command"], current)
        run = run_block("binary", "./worker", "old", "github-auto://Query-farm/vgi-demo@v0.2.0", {"command": "./special-name"})
        self.assertEqual(run["command"], "./special-name")

    def test_script_locations_follow_the_selected_release(self):
        location, _ = user_location({"repo": "vgi-lightgbm", "language": "Python",
            "release": {"tag": "v0.2.0"},
            "location": "uv run --with git+https://github.com/Query-farm/vgi-lightgbm@{tag} https://raw.githubusercontent.com/Query-farm/vgi-lightgbm/{tag}/lightgbm_worker.py"})
        self.assertEqual(location.count("v0.2.0"), 2)
        self.assertNotIn("{tag}", location)

    def test_catalog_merge_rejects_missing_or_old_protocol_evidence(self):
        for version in [None, "3.3.0"]:
            with self.assertRaises(RuntimeError):
                from_dump({"verified": True, "environment": {"engine_version": "v2.0.1", "protocol_version": version}})
        with self.assertRaises(ValueError):
            from_dump({"verified": True, "environment": {"engine_version": "v2.0.0", "protocol_version": "3.4.0"}})

    def test_protocol_34_is_required_without_a_downgrade_path(self):
        for version in ["3.4", "3.4.0", "3.4.1"]:
            self.assertEqual(require_protocol_version(version), version)
        for version in [None, "3.3.0", "3.5.0", "3.40.0", "2.0.1"]:
            with self.assertRaises(RuntimeError):
                require_protocol_version(version)

    def test_merge_rejects_old_protocol_without_changing_cache(self):
        with tempfile.TemporaryDirectory() as directory:
            current, incoming = Path(directory) / "current.json", Path(directory) / "incoming.json"
            original = '{"workers": {}}\n'
            current.write_text(original)
            incoming.write_text(json.dumps({"workers": {"vgi-demo": {
                "captured_at": "new", "results": {"sql": {"rows": [[1]], "protocol_version": "3.3.0", "engine_version": "2.0.1"}},
            }}}))
            with patch.object(capture, "RESULTS", current), self.assertRaises(RuntimeError):
                capture.phase_merge(argparse.Namespace(results=str(incoming)))
            self.assertEqual(current.read_text(), original)

    def test_partial_merge_keeps_original_results_and_dates(self):
        with tempfile.TemporaryDirectory() as directory:
            current, incoming = Path(directory) / "current.json", Path(directory) / "incoming.json"
            current.write_text(json.dumps({"workers": {"vgi-demo": {"captured_at": "old", "results": {"old sql": {"rows": [[1]]}}}}}))
            incoming.write_text(json.dumps({"workers": {
                "vgi-demo": {"captured_at": "new", "results": {"new sql": {"rows": [[2]], "protocol_version": "3.4.0", "engine_version": "2.0.1"}}},
                "vgi-failed": {"captured_at": "new", "results": {}, "error": "attach failed"},
            }}))
            with patch.object(capture, "RESULTS", current):
                capture.phase_merge(argparse.Namespace(results=str(incoming)))
            result = json.loads(current.read_text())["workers"]
            self.assertEqual(result["vgi-demo"]["captured_at"], "old")
            self.assertEqual(result["vgi-demo"]["results"]["old sql"]["rows"], [[1]])
            self.assertEqual(result["vgi-demo"]["results"]["new sql"]["captured_at"], "new")
            self.assertNotIn("vgi-failed", result)

    def test_public_showcase_does_not_inherit_optional_service_credentials(self):
        with tempfile.TemporaryDirectory() as directory:
            catalog, showcase, output = [Path(directory) / name for name in ["catalog.json", "showcase.json", "jobs.json"]]
            catalog.write_text(json.dumps({"workers": [
                {"repo": "vgi-demo", "slug": "demo", "catalog": "demo", "verification": {"verified": True, "location": "demo-worker", "needs_credentials": 3}},
            ]}))
            showcase.write_text(json.dumps({"demo": {"title": "Read public data", "sql": "SELECT * FROM demo.main.items"}}))
            with patch.object(capture, "CATALOG", catalog), patch.object(capture, "SHOWCASE", showcase):
                args = argparse.Namespace(repos="vgi-demo", out=str(output), showcase_only=True, include_credentials=False)
                capture.phase_plan(args)
                self.assertFalse(json.loads(output.read_text())[0]["bind_only"])
                showcase.write_text(json.dumps({"demo": {"title": "Read private data", "sql": "SELECT * FROM demo.main.items", "requiresCredentials": True}}))
                capture.phase_plan(args)
                self.assertEqual(json.loads(output.read_text()), [])
                args.include_credentials = True
                capture.phase_plan(args)
                self.assertTrue(json.loads(output.read_text())[0]["bind_only"])


if __name__ == "__main__":
    unittest.main()
