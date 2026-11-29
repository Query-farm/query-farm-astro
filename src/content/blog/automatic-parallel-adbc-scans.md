---
title: "ADBC Scanner goes parallel"
description: "ADBC Scanner can now read remote results through several Arrow streams at once. DuckDB handles the workers, and drivers supply the partitions automatically."
pubDate: 2026-11-29
author: "Query Farm Team"
tags: ["DuckDB", "ADBC", "Apache Arrow", "Extensions"]
extensions: ["adbc_scanner"]
draft: false
showDescription: false
heroImage: "/media/posts/automatic-parallel-adbc-scans/social.png"
heroImageAlt: "ADBC Scanner goes parallel. One result splits into three streams, each with a duck reading its own partition."
thumbnail: "/media/posts/automatic-parallel-adbc-scans/artwork.webp"
leadVisual:
  src: "/media/posts/automatic-parallel-adbc-scans/artwork.webp"
  alt: "A paper result table fans out into three green streams, each carrying data tiles and a golden duck: one result, several readers."
  width: 1440
  height: 480
nextStep:
  title: "ADBC Scanner"
  pitch: "Query remote databases through their ADBC drivers, with whole-query pushdown and automatic partition reads where supported."
  href: "/products/extensions/adbc_scanner/"
  cta: "Explore ADBC Scanner"
  extension: "adbc_scanner"
  installNote: "This release is published for DuckDB 2.0.1 in the Query.Farm extension repository."
  repo: "https://github.com/Query-farm/adbc_scanner"
---

[ADBC Scanner](/products/extensions/adbc_scanner/) connects DuckDB to remote databases through their ADBC drivers. Until now, each remote table scan used one Arrow stream and one DuckDB reader, even when the driver could expose its result as several independent partitions.

This release adds **automatic parallel partition reads**. When the driver supports them, DuckDB can read several parts of a result at once, each through its own connection. Attach your database read-only and query it as usual. There's no new setting to turn on.

This helps when DuckDB needs to bring remote rows into a local query, such as a join with a Parquet file on your laptop. Reading through several streams gives DuckDB more work to do while individual connections wait for data.

## Which drivers can use it?

Checked against driver documentation and source on **November 29, 2026**.

### Parallel reads supported

<table class="support-matrix support-matrix--drivers" aria-label="Drivers supporting parallel partition reads">
  <thead>
    <tr><th scope="col">Driver</th><th scope="col">What to expect</th></tr>
  </thead>
  <tbody>
    <tr>
      <td><a class="status-badge status-badge--available" href="https://arrow.apache.org/adbc/current/driver/flight_sql.html#partitioned-result-sets"><span class="status-badge__icon" aria-hidden="true">✓</span>Flight SQL</a></td>
      <td>Multiple readers when the server returns multiple result endpoints.</td>
    </tr>
    <tr>
      <td><a class="status-badge status-badge--available" href="https://adbc-drivers.org/drivers/datafusion/#partitioned-execution"><span class="status-badge__icon" aria-hidden="true">✓</span>DataFusion</a></td>
      <td>Supported since v0.26.0. Uses the plan's output partitions; plans with a shuffle default to one partition.</td>
    </tr>
    <tr>
      <td><a class="status-badge status-badge--available" href="https://github.com/redis/redis-adbc-driver/blob/v0.0.32/docs/partitioned-reads.md"><span class="status-badge__icon" aria-hidden="true">✓</span>Redis</a></td>
      <td>Scans of permanent, driver-managed tables, including projections and filters.</td>
    </tr>
    <tr>
      <td><a class="status-badge status-badge--available" href="https://github.com/adbc-drivers/kinetica/blob/rust/v7.2.1/rust/crates/kinetica-adbc/src/statement.rs#L1128"><span class="status-badge__icon" aria-hidden="true">✓</span>Kinetica</a></td>
      <td>Available in v7.2.1. Divides results into pieces that separate connections can read.</td>
    </tr>
  </tbody>
</table>

### Waiting on driver support

ADBC Scanner still works with these drivers using a single stream. They don't currently provide parallel partitions for its table scans.

<div class="support-legend" role="group" aria-label="Drivers that use single-stream scans pending partition support">
  <a class="status-badge status-badge--blocked" href="https://github.com/apache/arrow-adbc/blob/d0796e1188eaae1088a42a200c8eab6103fa9ca8/c/driver/postgresql/postgresql.cc#L630"><span class="status-badge__icon" aria-hidden="true">×</span>PostgreSQL</a>
  <a class="status-badge status-badge--blocked" href="https://github.com/apache/arrow-adbc/blob/d0796e1188eaae1088a42a200c8eab6103fa9ca8/c/driver/framework/statement.h#L110"><span class="status-badge__icon" aria-hidden="true">×</span>SQLite</a>
  <a class="status-badge status-badge--blocked" href="https://github.com/duckdb/duckdb/blob/v2.0.1/src/common/adbc/adbc.cpp#L943"><span class="status-badge__icon" aria-hidden="true">×</span>DuckDB</a>
  <a class="status-badge status-badge--blocked" href="https://github.com/adbc-drivers/snowflake/blob/2ec3ab4314e5ff1c4b128d8d6dbaca8ca8efe723/go/statement.go#L1293"><span class="status-badge__icon" aria-hidden="true">×</span>Snowflake</a>
  <a class="status-badge status-badge--blocked" href="https://github.com/adbc-drivers/bigquery/blob/b8a3b889be146a24beb6d2097b7e51c9250240e5/go/statement.go#L945"><span class="status-badge__icon" aria-hidden="true">×</span>BigQuery</a>
  <a class="status-badge status-badge--blocked" href="https://github.com/adbc-drivers/databricks/blob/5aed14a8f20532cdd87fa43d0afceaaf0eead832/go/statement.go#L313"><span class="status-badge__icon" aria-hidden="true">×</span>Databricks</a>
  <a class="status-badge status-badge--blocked" href="https://github.com/adbc-drivers/mysql/blob/bef98c58853c210fe6eb28af2e6b883853836639/go/mysql.go#L545"><span class="status-badge__icon" aria-hidden="true">×</span>MySQL</a>
  <a class="status-badge status-badge--blocked" href="https://github.com/adbc-drivers/trino/blob/d42c76ce4dd972ff1435aef9899c58dd46ad8a80/go/statement.go#L32"><span class="status-badge__icon" aria-hidden="true">×</span>Trino</a>
  <a class="status-badge status-badge--blocked" href="https://github.com/singhpratech/adbcbridge/blob/b8a0c54688a3e07ac2692d8c9bdfd3637c41610e/docs/how-it-works/partitioned-reads.md"><span class="status-badge__icon" aria-hidden="true">×</span>adbcBridge (ODBC)</a>
</div>

## Start with a read-only attachment

The SQL looks the same as before. Substitute your connection URI, driver, and table names:

```sql
ATTACH '<connection-uri>' AS remote (
    TYPE adbc,
    driver '<driver-name-or-library>',
    READ_ONLY
);

SELECT * FROM remote.schema_name.table_name;
```

Outside an explicit transaction, the scanner asks the driver for partitions. If the driver doesn't support them, it uses the usual single-stream scan. You can use the same attachment syntax in either case.

For this release, parallel reads apply to attached tables. Direct calls to `adbc_scan(...)` and `adbc_scan_table(...)` keep their existing behavior.

## ADBC already has a way to divide a result

ADBC has a [partitioned-results API](https://arrow.apache.org/adbc/current/cpp/api/group__adbc-statement-partition.html) for exactly this job. A driver can execute a query and return a set of tokens, each identifying a piece of the result. A client can then read those pieces independently.

ADBC Scanner now puts that API to work. It executes the table query once with `AdbcStatementExecutePartitions`, then hands the returned tokens to DuckDB's workers. Each worker opens a connection and uses `AdbcConnectionReadPartition` to get its own Arrow stream. When it finishes a partition, it can pick up another.

Adding readers doesn't mean running the SQL again. They're reading different pieces of the same result, and each stream belongs to one reader.

<figure>
  <picture>
    <source media="(max-width: 600px)" srcset="/blog/automatic-parallel-adbc-scans/partition-readers-mobile.svg" width="400" height="650" />
    <img src="/blog/automatic-parallel-adbc-scans/partition-readers.svg" alt="One table query produces three partition tokens. Three DuckDB workers use separate ADBC connections to turn those tokens into independent Arrow streams, which feed the local query pipeline." width="900" height="570" loading="lazy" />
  </picture>
  <figcaption>One query, three partitions, three readers. The driver supplies the partitions, and DuckDB assigns the workers.</figcaption>
</figure>

## Let the driver and DuckDB make the decision

We wanted this to work without adding another tuning knob. The driver already knows how many partitions it has, and DuckDB already has a scheduler and a thread budget.

The scanner discovers the partitions before DuckDB decides how many workers to schedule. That gives DuckDB the information it needs to assign readers, without a separate `scan_threads` option on the attachment.

If you want to control the thread budget, use DuckDB's existing setting:

```sql
SET threads = 4;
```

With this setting, a scan with eight partitions can have up to four readers working at once. A scan with two partitions can use at most two. DuckDB may schedule fewer depending on the rest of the query.

Each active reader uses a remote connection, so this also affects the load on your database when several scans are running. The scanner opens connections as they're needed.

## Push down first, read partitions when needed

Our [previous release](/blog/one-query-one-arrow-stream-adbc-duckdb-2/) added whole-query pushdown. When a compatible remote database can do the join or aggregate itself, DuckDB can ask it to run the whole query and return only the answer. That remains enabled by default.

Parallel reads help with the rows that still need to come back to DuckDB. A query that joins a remote table with a local file, for example, needs DuckDB to finish the join. That remote table scan can now use partitions.

The two features work together automatically. You don't need to set `query_pushdown false` to get parallel reads.

## Transactions and early limits

Scans inside an explicit transaction still use one reader, as do read-write attachments. The choice happens when a query runs, so a prepared query can use serial reads inside `BEGIN` and parallel reads after `COMMIT`.

Queries that can stop reading early, such as a streaming `LIMIT`, also use one partition reader for now. A quick look at a few rows shouldn't leave other readers waiting on a server after DuckDB already has its answer.

## Try the release

The release is available for **DuckDB 2.0.1** from the [Query.Farm extension repository](/blog/duckdb-2-query-farm-repository/). In a fresh DuckDB session:

```sql
SET allow_extension_repositories = 'allowed';

CREATE EXTENSION REPOSITORY IF NOT EXISTS query_farm
    WITH PREFIX 'https://duckdb-extensions.query.farm';

INSTALL adbc_scanner FROM query_farm;
LOAD adbc_scanner FROM query_farm;
```

If it's already installed, replace the install line with `FORCE INSTALL adbc_scanner FROM query_farm;` before loading it. Then attach your database read-only and try your queries.

Thanks to [Albert Wong](https://github.com/alberttwong) for the [original parallel-partition contribution](https://github.com/Query-farm/adbc_scanner/pull/22), which made this release possible. For a closer look at the implementation, see the [partition-scan documentation](https://github.com/Query-farm/adbc_scanner/blob/ec1f2c2c060599f746e8838da59ec17760fc3e5e/docs/partitioned-scans.md).
