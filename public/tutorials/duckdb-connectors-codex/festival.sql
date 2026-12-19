-- DuckDB 2.0.1 with Git and uv on PATH. Run with duckdb -bail < festival.sql
SELECT version();
CREATE EXTENSION REPOSITORY IF NOT EXISTS query.farm;
INSTALL AND LOAD vgi FROM query.farm;

SELECT protocol_name, protocol_version
FROM vgi_protocols(
  'uvx --from git+https://github.com/Query-farm/vgi-ortools@v0.5.0 vgi-ortools'
)
WHERE protocol_name = 'vgi.v3';

ATTACH 'ortools' AS ortools (
  TYPE vgi,
  LOCATION 'uvx --from git+https://github.com/Query-farm/vgi-ortools@v0.5.0 vgi-ortools'
);

SELECT ['Ada', 'Bea', 'Cam'][worker+1] AS photographer,
       ['Pier', 'Hall', 'Park'][task+1] AS stage,
       cost AS minutes, status
FROM ortools.main.solve_assignment(
  cost := [[0,0,3],[0,1,4],[0,2,24],
           [1,0,5],[1,1,19],[1,2,18],
           [2,0,9],[2,1,14],[2,2,2]]::BIGINT[][],
  maximize := false
)
ORDER BY worker;
