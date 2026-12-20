"""Reproduce the PDF tutorial from its pinned public release using DuckDB 2.0.1 and pdftoppm.

Run with uv run --with duckdb==2.0.1 python scripts/articles/capture-pdf-tutorial.py
"""
import hashlib
import io
import json
import os
import pathlib
import re
import shutil
import subprocess
import tempfile
import urllib.request
import zipfile

import duckdb

ROOT = pathlib.Path(__file__).resolve().parents[2]
SLUG = "duckdb-query-pdf-tables"
URL = "https://github.com/Query-farm/vgi-pdf-extractor/releases/download/v0.3.0/flight-cancellations.zip"
SHA256 = "68eb8c26e2c41f3a65215e4b5de6e90ab4a291cdca544d7a40290bc6419397b3"
MEDIA = ROOT / "public/media/posts" / SLUG


def capture():
    with urllib.request.urlopen(URL, timeout=90) as source:
        bundle = source.read(4_000_000)
    if hashlib.sha256(bundle).hexdigest() != SHA256:
        raise ValueError("Unexpected flight demo archive")
    with zipfile.ZipFile(io.BytesIO(bundle)) as archive:
        for name in ("january.pdf", "december.pdf", "flights.sql"):
            pathlib.Path(name).write_bytes(archive.read(name))
    sql_path = pathlib.Path("flights.sql")
    sql = sql_path.read_text()
    assert sql.count("github-auto://Query-farm/vgi-pdf-extractor@v0.3.0") == 2
    # The immutable v0.3.0 archive uses the path shorthand. Make the input
    # explicit in both the tutorial and its runnable SQL before capturing results.
    sql, count = re.subn(
        r"ATTACH '(january\.pdf|december\.pdf)' AS (\w+) \(\s*TYPE vgi,\s*LOCATION ('[^']+')\s*\);",
        r"ATTACH 'pdf_extractor' AS \2 (\n  TYPE vgi,\n  LOCATION \3,\n  PDF_PATH '\1'\n);",
        sql,
    )
    assert count == 2
    sql = re.sub(
        r"read_table\('Table 6A', layout := 'report',\s+validation := 'strict', expected_rows := (\d+)\);",
        r"read_table(\n  'Table 6A', layout := 'report',\n"
        r"  expected_rows := \1,  -- Optional check against the number of airlines\n"
        r"  validation := 'strict'\n);",
        sql,
    )
    statements = [s.strip() + ";" for s in re.sub(r"^--.*$", "", sql, flags=re.M).split(";") if s.strip()]
    assert len(statements) == 13
    source_sql = """SELECT _page, _row,
       'https://rosap.ntl.bts.gov/view/dot/84113/dot_84113_DS1.pdf#page='
       || _page AS source_page
FROM jan_flights
WHERE airline = 'PSA AIRLINES';"""
    browse_sql = "SHOW TABLES FROM flight_report.extracted;"
    totals_sql = """SELECT carrier1 AS label, _row_type,
       flight_operations_scheduled AS scheduled,
       flight_operations_cancelled AS cancelled
FROM flight_report.read_table(
  'Table 6A', layout := 'report', include_totals := true
)
WHERE _row_type <> 'detail';"""
    sql = sql.replace("-- To browse every grid interactively, run " + browse_sql, browse_sql)
    sql = sql.replace(statements[4], statements[4] + "\n\n-- Inspect the summary excluded from jan_flights.\n" + totals_sql)
    sql_path.write_text(sql.replace(statements[8], source_sql + "\n\n" + statements[8]))
    examples = []
    native = {}
    analysis = {
        5: ("check-totals", "Reconcile the January totals"),
        6: ("most-cancellations", "Rank by number of cancellations"),
        7: ("highest-rate", "Rank by share of scheduled flights"),
        11: ("missing-carriers", "Find unmatched or repeated airline names"),
        12: ("rate-changes", "Compare cancellation rates in percentage points"),
    }
    captures = []
    with duckdb.connect() as db:
        for i, query in enumerate(statements):
            if i == 3:
                assert len(db.execute(browse_sql).fetchall()) == 84
            if i == 5:
                summary = db.execute(totals_sql)
                native["totals"] = dict(sql=totals_sql, expectedColumns=[c[0] for c in summary.description],
                                        expectedRows=summary.fetchall())
                assert native["totals"]["expectedRows"] == [("TOTAL AIRPORTS SERVED", "subtotal", 539747, 16312)]
            if i == 8:
                page, row, url = db.execute(source_sql).fetchone()
                assert (page, row) == (27, 26) and url.endswith("#page=27")
                native["source"] = dict(sql=source_sql, url=url)
            result = db.execute(query)
            if i in analysis or i in (3, 8):
                item = dict(sql=query, expectedColumns=[col[0] for col in result.description], expectedRows=result.fetchall())
                if i in analysis:
                    identifier, title = analysis[i]
                    examples.append(dict(id=identifier, title=title, **item))
                else:
                    native["find" if i == 3 else "cells"] = item
        native.update(attach="\n".join(statements[:3]), january=statements[4], december="\n\n".join(statements[9:11]))
        setup = []
        for table in ("jan_flights", "dec_flights"):
            records = db.execute(f"FROM {table} ORDER BY _row").fetchall()
            assert len(records) == (14 if table == "jan_flights" else 15)
            if table == "jan_flights":
                captures = [dict(airline=a, scheduled=s, cancelled=c, row=r) for a, s, c, p, r in records]
            values = ",\n".join("  ('{}', {}, {}, {}, {})".format(a.replace("'", "''"), s, c, p, r)
                                 for a, s, c, p, r in records)
            setup.append(f"CREATE OR REPLACE TABLE {table} (airline VARCHAR, scheduled BIGINT, cancelled BIGINT, "
                         f"_page INTEGER, _row INTEGER);\nINSERT INTO {table} VALUES\n{values};")
    challenge = dict(
        id="southwest-share",
        title="What share of all January cancellations came from Southwest?",
        prompt="Use jan_flights to return one column called share_pct, rounded to two decimal places. Count Southwest’s cancellations as a share of cancellations across all 14 airlines.",
        hint="A WHERE clause would remove the other airlines from the denominator. Apply FILTER to the numerator alone.",
        starter="SELECT sum(cancelled) AS all_cancellations\nFROM jan_flights;",
        solution="SELECT round(100.0 * sum(cancelled) FILTER (WHERE airline = 'SOUTHWEST AIRLINES')\n             / sum(cancelled), 2) AS share_pct\nFROM jan_flights;",
        success="Southwest accounted for 18.49% of all cancellations in the table. Its own cancellation rate was 2.86%.",
        columns=["share_pct"], rows=[[18.49]],
    )
    setup = "\n".join(setup)
    with duckdb.connect() as db:
        db.execute(setup)
        for example in examples:
            assert db.execute(example["sql"]).fetchall() == example["expectedRows"]
        assert [list(row) for row in db.execute(challenge["solution"]).fetchall()] == challenge["rows"]
    fixture = dict(slug=SLUG, extension="DuckDB", bundle=f"/media/posts/{SLUG}/flight-cancellations.zip", setup=setup, sampleTables=[], native=native,
                   carriers=captures, examples=examples, challenge=challenge)
    MEDIA.mkdir(parents=True, exist_ok=True)
    # Use the archived PDF bytes for both the inline viewer and local walkthrough.
    shutil.copyfile("january.pdf", MEDIA / "january.pdf")
    with zipfile.ZipFile(MEDIA / "flight-cancellations.zip", "w") as download:
        for name in ("january.pdf", "december.pdf", "flights.sql"):
            download.writestr(zipfile.ZipInfo(name), pathlib.Path(name).read_bytes(), zipfile.ZIP_DEFLATED)
    subprocess.run(["pdftoppm", "-f", "27", "-l", "27", "-singlefile", "-r", "144", "-png",
                    "january.pdf", str(MEDIA / "page-27")], check=True)
    # Crop the original table at 2.5 pixels per PDF point. Keep the dimensions in sync with the row overlay.
    subprocess.run(["pdftoppm","-f","27","-l","27","-singlefile","-r","180","-png",
                    "-x","170","-y","225","-W","1640","-H","726","january.pdf",str(MEDIA/"table-6a")], check=True)
    path = ROOT / "src/data/tutorials" / (SLUG + ".json")
    path.write_text(json.dumps(fixture, indent=2, ensure_ascii=False) + "\n")
    print("Verified the release ZIP, both source PDFs, five saved-result queries and the challenge.")


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as directory:
        os.chdir(directory)
        capture()
