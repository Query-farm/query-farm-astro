SET allow_extension_repositories = 'allowed';
CREATE EXTENSION REPOSITORY IF NOT EXISTS query_farm
WITH PREFIX 'https://duckdb-extensions.query.farm';
INSTALL vgi FROM query_farm;
LOAD vgi FROM query_farm;
INSTALL httpfs;
LOAD httpfs;
ATTACH 'rdap' (TYPE vgi, LOCATION 'github-auto://Query-farm/vgi-rdap@v0.1.0');

CREATE TEMP TABLE traffic(ip, requests) AS VALUES
  ('8.8.8.8', 1000), ('1.1.1.1', 80), ('invalid', 10);
CREATE TEMP TABLE registrations AS
SELECT r.*
FROM (SELECT DISTINCT ip FROM traffic) t,
     rdap.main.lookup(t.ip) r;

SELECT t.ip, t.requests, r.network_name, r.country, r.error
FROM traffic t
LEFT JOIN registrations r ON r.query = t.ip
ORDER BY t.requests DESC;

SELECT
  (SELECT sum(requests) FROM traffic) AS input_requests,
  sum(t.requests) AS joined_requests,
  sum(t.requests) FILTER (WHERE r.error IS NOT NULL) AS unresolved_requests
FROM traffic t
LEFT JOIN registrations r ON r.query = t.ip;
