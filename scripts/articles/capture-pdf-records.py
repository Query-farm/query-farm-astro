"""Run with uv run --with duckdb==2.0.1 python scripts/articles/capture-pdf-records.py.

Requires uv, pdftoppm, and the two original public PDFs in MEDIA. Verify their
identities before running the exact SQL used in both the article and Orchard.
"""
import hashlib
from datetime import datetime, timezone
import json
import os
import subprocess
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

import duckdb

ROOT = Path(__file__).resolve().parents[2]
MEDIA = ROOT / "public/media/posts/duckdb-pdf-records"
DATA = ROOT / "src/data/pdf-aviation.generated.json"
SOURCES = {
    "january.pdf": ("https://rosap.ntl.bts.gov/view/dot/84113/dot_84113_DS1.pdf",
                    "07c491235289470531c79e40f51bd7dc00605ce2ee9882b2dd35bce7b0a28411"),
    "upsets.pdf": ("https://asrs.arc.nasa.gov/docs/rpsts/upsets.pdf",
                   "f9fb8340d71e4237f03843956e800be728b7a7f623b8b6cc9bb0a7b6890a78a6"),
}
VERSION = "0.2.2"
WHEEL = f"https://github.com/Query-farm/vgi-pdf-catalog/releases/download/v{VERSION}/vgi_pdf_catalog_worker-{VERSION}-py3-none-any.whl"
LOCATION = f"uvx --python 3.14 --from {WHEEL} vgi-pdf-catalog-worker"
SETUP = f"""CREATE EXTENSION REPOSITORY IF NOT EXISTS query.farm;
INSTALL AND LOAD vgi FROM query.farm;

ATTACH 'january.pdf' AS flights (
  TYPE vgi,
  LOCATION '{LOCATION}'
);
ATTACH 'upsets.pdf' AS safety (
  TYPE vgi,
  LOCATION '{LOCATION}'
);"""
BOUNDARIES = """  starts_with := 'ACN', ends_with := 'Date',
  columns := {'ACN': 'VARCHAR', 'Date': 'VARCHAR'}"""
QUERIES = {
    "structure": """SELECT 'DOT' AS source, page_count, table_count, pages_without_text
FROM flights.document
UNION ALL
SELECT 'NASA', page_count, table_count, pages_without_text
FROM safety.document
ORDER BY source;""",
    "find": """SELECT page, table_no, label
FROM flights.find_tables('flight cancellations')
ORDER BY page;""",
    "ranking": """CREATE TEMP TABLE carriers AS
SELECT carrier1 AS airline,
       flight_operations_scheduled AS scheduled,
       flight_operations_cancelled AS cancelled,
       _page, _row
FROM flights.read_table('Table 6A', layout := 'report');

SELECT airline, scheduled, cancelled,
       round(100.0 * cancelled / scheduled, 2) AS pct
FROM carriers
ORDER BY cancelled / scheduled DESC, airline
LIMIT 3;""",
    "check": """SELECT count(*) AS carriers, sum(scheduled) AS scheduled,
       sum(cancelled) AS cancelled
FROM carriers;""",
    "cells": """SELECT col_no, value, viewer_url
FROM flights.cells
WHERE page = 27 AND table_no = 1
  AND row_no = (SELECT _row FROM carriers WHERE airline = 'PSA AIRLINES')
  AND col_no IN (4, 6)
ORDER BY col_no;""",
    "kinds": """SELECT kind, records, starts_with
FROM safety.record_types;""",
    "pairs": """SELECT acn, _page, date
FROM safety.records.entry
WHERE acn = '2081933'
ORDER BY _page;""",
    "extract": f"""CREATE TEMP TABLE headers AS
SELECT acn, date AS report_month, _page, _validation
FROM safety.read_records(
{BOUNDARIES}
);

SELECT _validation, count(*) AS headings,
       count(report_month) AS dated, count(DISTINCT acn) AS ids
FROM headers
GROUP BY _validation
ORDER BY _validation;""",
    "duplicates": """SELECT acn, count(*) AS headings, count(report_month) AS dated
FROM headers
GROUP BY acn
HAVING count(*) <> 2 OR count(report_month) <> 1;""",
    "records": """SELECT acn, report_month, _page
FROM headers
WHERE report_month IS NOT NULL AND _validation = 'native'
ORDER BY _page
LIMIT 3;""",
    "years": """SELECT left(report_month, 4) AS year, count(*) AS reports
FROM headers
WHERE report_month IS NOT NULL AND _validation = 'native'
GROUP BY year
ORDER BY year;""",
    "lines": """SELECT page, line_no, text
FROM safety.lines
WHERE text LIKE 'ACN: 2081933%'
ORDER BY page;""",
}


def crop(name, source, page, box, marks):
    left, top, width, height = box
    scale = 3
    subprocess.run([
        "pdftoppm", "-f", str(page), "-l", str(page), "-singlefile", "-png",
        "-r", str(72 * scale), "-x", str(left * scale), "-y", str(top * scale),
        "-W", str(width * scale), "-H", str(height * scale), source, name,
    ], check=True)
    rects = []
    for field, x, y, right, bottom in marks:
        assert left <= x < right <= left + width and top <= y < bottom <= top + height
        rects.append(dict(field=field, x=round(x-left-1, 2), y=round(y-top-1, 2),
                          w=round(right-x+2, 2), h=round(bottom-y+2, 2)))
    return dict(source=source, page=page, width=width, height=height, marks=rects)


def capture():
    os.chdir(MEDIA)
    for name, (_, digest) in SOURCES.items():
        assert hashlib.sha256(Path(name).read_bytes()).hexdigest() == digest
    out = dict(setup=SETUP, version=VERSION, sources={k: v[0] for k, v in SOURCES.items()})
    results = {}
    with duckdb.connect(config={"threads": 1}) as db:
        db.execute(SETUP)
        out["engine"] = db.execute("SELECT version()").fetchone()[0].removeprefix("v")
        out["protocol"] = db.execute("SELECT protocol_version FROM vgi_protocols(?) WHERE protocol_name='vgi.v3'", [LOCATION]).fetchone()[0]
        assert out["engine"] == "2.0.1" and out["protocol"].startswith("3.4.")
        out["capturedAt"] = datetime.now(timezone.utc).isoformat(timespec="seconds")
        for key, sql in QUERIES.items():
            print(key, flush=True)
            result = db.execute(sql)
            rows = [list(row) for row in result.fetchall()]
            if key == "cells":
                assert [r[1] for r in rows] == ["21094", "1899"]
                continue  # Never publish local file URLs.
            results[key] = dict(columns=[c[0] for c in result.description],
                                types=[str(c[1]) for c in result.description], rows=rows, more=False)
        assert results["ranking"]["rows"][0][:3] == ["PSA AIRLINES", 21094, 1899]
        assert results["check"]["rows"] == [[14, 539747, 16312]]
        assert results["structure"]["rows"] == [["DOT", 55, 84, 0], ["NASA", 137, 0, 0]]
        assert results["kinds"]["rows"] == [["entry", 100, "ACN"]]
        assert results["pairs"]["rows"] == [["2081933", 5, None], ["2081933", 15, "202401"]]
        assert results["duplicates"]["rows"] == []
        assert sum(n for _, n in results["years"]["rows"]) == 50
        words = db.execute("""SELECT text,x0,top,x1,bottom FROM flights.words
            WHERE page=27 AND (text IN ('PSA','21094','1899','SCHEDULED','539,747','16,312')
            OR (text='CANCELLED' AND x0<520)) ORDER BY word_no""").fetchall()
        fields = db.execute(f"""SELECT page,field_name,x0,top,x1,bottom
            FROM safety.read_records(
{BOUNDARIES}, output := 'fields')
            WHERE page IN (5,15) AND top < 140 AND field_name IN ('acn','date')
            ORDER BY page,top""").fetchall()
        assert len(words) == 7 and len(fields) == 3
        out["images"] = {
            "carriers": crop("carriers", "january.pdf", 27, (62, 116, 558, 260), words),
            "synopsis": crop("synopsis", "upsets.pdf", 5, (63, 66, 217, 55),
                             [r[1:] for r in fields if r[0] == 5]),
            "detail": crop("detail", "upsets.pdf", 15, (63, 66, 217, 89),
                           [r[1:] for r in fields if r[0] == 15]),
        }
    out.update(queries=QUERIES, results=results)
    DATA.write_text(json.dumps(out, indent=2, allow_nan=False) + "\n")
    sql = "\n".join(f"-- {url}\n" for url, _ in SOURCES.values()) + "\n\n".join([SETUP, *QUERIES.values()]) + "\n"
    Path("aviation.sql").write_text(sql)
    with ZipFile("aviation.zip", "w") as archive:
        for name in [*SOURCES, "aviation.sql"]:
            archive.writestr(ZipInfo(name), Path(name).read_bytes(), compress_type=ZIP_DEFLATED)


if __name__ == "__main__":
    capture()
