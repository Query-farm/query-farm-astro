-- DuckDB 2.0.1 or later: register the repository, install and load.
CREATE EXTENSION REPOSITORY IF NOT EXISTS query.farm;
INSTALL AND LOAD datasketches FROM query.farm;

CREATE OR REPLACE TABLE requests AS
SELECT i::INTEGER AS id,
 CASE WHEN i <= 95 THEN 'fast' ELSE 'slow' END AS region,
 CASE WHEN i <= 95 THEN 100.0 ELSE 1000.0 END::DOUBLE AS latency_ms
FROM range(1,101) t(i);
