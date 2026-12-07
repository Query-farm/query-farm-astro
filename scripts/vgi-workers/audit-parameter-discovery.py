#!/usr/bin/env python3
"""Triage string parameter discovery in the harvested worker catalog, offline.

This is a heuristic review queue, not a linter or a count of defective workers.
It never imports workers, contacts APIs, or edits the released catalog. Repeated
declarations are grouped while retaining every function/overload occurrence.
"""

from __future__ import annotations

import argparse
import collections
import hashlib
import json
import re
from pathlib import Path

from catalog_store import CATALOG_DIR, read_catalog

ROOT = Path(__file__).resolve().parents[2]
SELECTOR = re.compile(
    r"^(?:agency|version|flow|codelist|key|database|dataset(?:_id)?|endpoint|route|"
    r"series_ids?|survey|frequency|measure|facets?_json|filters?_json|parameter(?:s_json)?|"
    r"filter_value|dimension(?:s|_id)?|metrics?|indicators?|variants?|models?|model_id|"
    r"region|country|area|event|team|league|competition|calendar|exchange|"
    r"status|state|mode|format|output_format|sort|order_by|sort_direction|"
    r"transform|method|algorithm|language|units?|datum|product|type)$"
)
FINITE = re.compile(r"\b(?:one of|valid values|allowed values|accepted values)\b", re.I)


def classify(argument: dict, object_names: set[str]) -> str:
    """Use only explicit hints; do not infer semantic validity from a regex."""
    if argument.get("choices") is not None:
        return "declared_choices"
    description = argument.get("description") or ""
    if not description.strip():
        return "missing_description"
    # A mention of a local object is evidence of a prose hint, not proof that
    # the lookup is callable without other prerequisites or returns all values.
    tokens = set(re.findall(r"[a-z][a-z0-9_]+", description.lower()))
    if tokens & object_names and re.search(r"\b(?:from|see|use|returned|via|in|lists|search|inspect)\b", description, re.I):
        return "lookup_mentioned"
    if FINITE.search(description) or (
        argument.get("name") == "transform" and "r (row-standardised), b (binary)" in description
    ):
        return "possible_finite_set_in_prose"
    if SELECTOR.fullmatch(argument.get("name") or ""):
        return "selector_without_lookup_hint"
    return "other_string_input"


def audit(catalog: dict, digest: str) -> dict:
    """Count all string-bearing declarations and group potential review items."""
    counts: collections.Counter[str] = collections.Counter()
    kinds: collections.Counter[str] = collections.Counter()
    groups: dict[tuple, dict] = {}
    workers_with_strings: set[str] = set()
    function_count = 0
    scalar_string_count = 0
    string_count = 0
    for worker in catalog["workers"]:
        names = {
            obj["name"].lower()
            for schema in worker.get("schemas", [])
            for kind in ("functions", "tables")
            for obj in schema.get(kind, [])
        }
        for schema in worker.get("schemas", []):
            for index, function in enumerate(schema.get("functions", [])):
                function_count += 1
                for argument in function.get("arguments", []):
                    type_name = argument.get("type") or ""
                    if not re.search(r"\bVARCHAR\b", type_name):
                        continue
                    string_count += 1
                    scalar_string_count += type_name == "VARCHAR"
                    workers_with_strings.add(worker["repo"])
                    category = classify(argument, names)
                    counts[category] += 1
                    kinds[function["kind"]] += 1
                    if category not in {
                        "missing_description", "possible_finite_set_in_prose", "selector_without_lookup_hint"
                    }:
                        continue
                    key = (
                        worker["repo"], schema["name"], argument.get("name"), type_name,
                        argument.get("description"), argument.get("pattern"), category,
                    )
                    if key not in groups:
                        groups[key] = {
                            "repo": worker["repo"], "release": worker.get("release", {}).get("tag"),
                            "schema": schema["name"], "argument": argument.get("name"),
                            "type": type_name, "description": argument.get("description"),
                            "pattern": argument.get("pattern"), "category": category,
                            "source_url": worker.get("repo_url"), "occurrences": [],
                        }
                    groups[key]["occurrences"].append({
                        "function": function["name"], "kind": function["kind"],
                        "schema_function_index": index, "position": argument.get("position"),
                        "named": argument.get("named"), "default": argument.get("default"),
                    })
    candidates = sorted(groups.values(), key=lambda g: (
        g["category"], g["repo"], g["schema"], g["argument"] or "", g["description"] or ""
    ))
    return {
        "schema_version": 1,
        "catalog_generated_at": catalog.get("generated_at"),
        "catalog_sha256": digest,
        "method": "Offline metadata triage; candidates require source review. No live validity claims.",
        "scope": {
            "workers": len(catalog["workers"]), "function_declarations": function_count,
            "workers_with_string_arguments": len(workers_with_strings),
            "varchar_arguments": scalar_string_count, "string_bearing_arguments": string_count,
            "string_arguments_by_function_kind": dict(sorted(kinds.items())),
            "classifications": dict(sorted(counts.items())), "candidate_groups": len(candidates),
            "candidate_workers": len({g["repo"] for g in candidates}),
        },
        "candidates": candidates,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--catalog", type=Path, default=CATALOG_DIR,
                        help="catalog directory (one JSON per worker) or a legacy single catalog JSON file")
    parser.add_argument("--output", type=Path, help="Write JSON here instead of stdout")
    args = parser.parse_args()
    catalog = read_catalog(args.catalog)
    # Digest of the assembled catalog, so it doesn't depend on the on-disk layout.
    canonical = json.dumps(catalog, sort_keys=True, ensure_ascii=False, separators=(",", ":")).encode()
    report = audit(catalog, hashlib.sha256(canonical).hexdigest())
    output = json.dumps(report, indent=2, ensure_ascii=False) + "\n"
    if args.output:
        args.output.write_text(output)
        print(json.dumps(report["scope"], indent=2))
    else:
        print(output, end="")


if __name__ == "__main__":
    main()
