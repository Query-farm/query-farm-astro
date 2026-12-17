# /// script
# requires-python = ">=3.10"
# dependencies = ["duckdb==2.0.1"]
# ///
"""Make a kdb+ HDB and Parquet fills for the Query Farm article.

uv run benchmark.py --demo        # one day, 10,000 quotes, no timings
uv run benchmark.py               # 20 sessions, 20M quotes, seven timed runs
Choose a NEW directory with --out. Requires network access on first use.
"""
import argparse
import datetime as dt
import json
import os
import platform
import random
import statistics
import time
from pathlib import Path

import duckdb

LOCATION = "github-auto://Query-farm/vgi-kdb-files@v0.4.1"
INSTALL = """SET allow_extension_repositories = 'allowed';
CREATE EXTENSION REPOSITORY IF NOT EXISTS query_farm
    WITH PREFIX 'https://duckdb-extensions.query.farm';
INSTALL vgi FROM query_farm;
LOAD vgi FROM query_farm;"""

# An update pair per symbol per four seconds. S000 is first in each round.
# Integer arithmetic keeps both halves of each pair inside one microsecond.
QUOTES = """
WITH ticks AS (
  SELECT (i // {daily})::INT AS d, (i // 2) % 100 AS s,
         (i % {daily}) // 200 AS r, i % 2 AS revision
  FROM range({rows}) t(i)
), prices AS (
  SELECT DATE '2026-03-02' + (d + 2 * (d // 5))::INT AS date, s, r, revision,
         10000 + 5 * s + (17 * r + d) % 101 + 3 * revision AS cents
  FROM ticks
)
SELECT date, printf('S%03d', s) AS sym,
       make_timestamp_ns(epoch_ns(date + TIME '09:30:00')
         + r * 4000000000 + s * 1000000 + 100 + revision * 800) AS ts,
       cents / 100.0 AS bid, (cents + 2 + (s + r) % 3) / 100.0 AS ask
FROM prices
"""
FILLS = """
SELECT i + 1 AS fill_id, printf('S%03d', i % 100) AS sym,
       make_timestamp_ns(epoch_ns(TIMESTAMP '2026-03-02 09:30:00')
         + (i // 100) * 200000000000 + (i % 100) * 1000000 + 600) AS ts
FROM range({fills}) t(i)
"""
MATCH = """
SELECT f.fill_id, f.sym, f.ts AS fill_ts, q.ts AS quote_ts,
       q.bid, q.ask, epoch_ns(f.ts) - epoch_ns(q.ts) AS age_ns
FROM 'fills.parquet' AS f
ASOF LEFT JOIN (
    SELECT sym, ts, bid, ask
    FROM kdb.main.quote
    WHERE date = DATE '2026-03-02'
) AS q
ON f.sym = q.sym AND f.ts >= q.ts
""".strip()


def query_for(end):
    return f"""SELECT count(*), round(avg(ask - bid) * 100, 6) AS spread_cents
FROM kdb.main.quote
WHERE date BETWEEN DATE '2026-03-02' AND DATE '2026-03-{end:02d}'"""


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--demo", action="store_true")
    parser.add_argument("--out", type=Path)
    args = parser.parse_args()
    out = args.out or Path("quote-demo" if args.demo else "quote-bench")
    out.mkdir()  # Never write into a pre-existing HDB.
    os.chdir(out)
    days, daily = (1, 10_000) if args.demo else (20, 1_000_000)
    fills = daily // 100
    with duckdb.connect() as db:
        db.execute(INSTALL)
        db.execute("SET threads = 1")
        db.execute(f"ATTACH 'kdb' AS kdb (TYPE vgi, LOCATION '{LOCATION}')")
        quotes = QUOTES.format(daily=daily, rows=daily * days)
        db.execute(f"""COPY ({quotes}) TO 'hdb'
            (FORMAT 'kdb.kdb', table_name 'quote', partition_column 'date',
             symbol_columns 'sym', compression_method 'lz4')""")
        db.execute("DETACH kdb")
        db.execute(f"COPY ({FILLS.format(fills=fills)}) TO 'fills.parquet' (FORMAT PARQUET)")
        attach = f"""ATTACH 'kdb' AS kdb (
    TYPE vgi, LOCATION '{LOCATION}',
    DATABASE 'hdb'
);
SHOW TABLES FROM kdb;"""
        print(db.execute(attach).fetchall())
        Path("match.sql").write_text(INSTALL + "\n" + attach + "\n" + MATCH +
                                     "\nORDER BY f.fill_id LIMIT 3;\n")
        db.execute("SET threads = 4")
        print(db.execute("DESCRIBE kdb.main.quote").fetchall())
        assert db.execute("SELECT typeof(ts) FROM kdb.main.quote LIMIT 1").fetchone() == ("TIMESTAMP_NS",)
        assert db.execute("SELECT typeof(ts) FROM 'fills.parquet' LIMIT 1").fetchone() == ("TIMESTAMP_NS",)
        # Display timestamps as text. Python datetime loses sub-microsecond digits.
        print(db.execute(f"""SELECT fill_id, sym, fill_ts::VARCHAR, quote_ts::VARCHAR,
            bid, ask, age_ns FROM ({MATCH}) ORDER BY fill_id LIMIT 3""").fetchall())
        # Force actual use of the matching quote and verify every row separately.
        check_join = f"""SELECT count(*), count(quote_ts), min(age_ns), max(age_ns),
            round(sum(ask - bid), 2) FROM ({MATCH})"""
        check = db.execute(check_join).fetchone()
        assert check[:4] == (fills, fills, 500, 500), check
        # Change only the lookup keys. Report age from the original timestamps.
        coarse = MATCH.replace("f.ts >= q.ts", "f.ts::TIMESTAMP >= q.ts::TIMESTAMP")
        future = db.execute(f"""SELECT count(*) FILTER (WHERE age_ns < 0),
            min(age_ns), max(age_ns) FROM ({coarse})""").fetchone()
        assert future == (fills, -300, -300), future
        print("Future quotes after casting both keys to TIMESTAMP:", future[0])
        assert db.execute("SELECT date, count(*) FROM kdb.main.quote GROUP BY 1 ORDER BY 1").fetchall() == [
            (dt.date(2026, 3, 2) + dt.timedelta(days=i + 2 * (i // 5)), daily) for i in range(days)]
        if args.demo:
            print("From the new directory run duckdb < match.sql")
            return

        queries = {"1 day": query_for(2), "5 days": query_for(6),
                   "20 days": query_for(27), "ASOF": check_join}
        expected = {}
        for n, end in [(1, 2), (5, 6), (20, 27)]:
            # Calculate the reference aggregate from the generator, outside the timer.
            reference = query_for(end).replace("kdb.main.quote", f"({quotes})")
            expected[f"{n} day" if n == 1 else f"{n} days"] = db.execute(reference).fetchone()
        expected["ASOF"] = check
        results = {}
        rng = random.Random(42)
        for threads in (1, 4):
            db.execute(f"SET threads = {threads}")
            for key, sql in queries.items():
                assert db.execute(sql).fetchone() == expected[key]
            elapsed = {k: [] for k in queries}
            for _ in range(7):
                for key in rng.sample(list(queries), len(queries)):
                    start = time.perf_counter_ns()
                    result = db.execute(queries[key]).fetchone()
                    millis = (time.perf_counter_ns() - start) / 1e6
                    assert result == expected[key], (key, result, expected[key])
                    elapsed[key].append(round(millis, 3))
            results[str(threads)] = {
                k: {"median_ms": statistics.median(v), "runs_ms": v} for k, v in elapsed.items()
            }
        info = {
            "duckdb": duckdb.__version__, "worker": LOCATION, "platform": platform.platform(),
            "vgi_extension": db.execute("SELECT extension_version FROM duckdb_extensions() WHERE extension_name='vgi'").fetchone()[0],
            "hdb_bytes": sum(p.stat().st_size for p in Path("hdb").rglob("*") if p.is_file()),
            "dates": days, "quotes_per_day": daily, "fills": fills, "queries": queries,
            "answers": expected, "threads": results,
        }
        Path("results.json").write_text(json.dumps(info, indent=2) + "\n")
        print(json.dumps(info, indent=2))


if __name__ == "__main__":
    main()
