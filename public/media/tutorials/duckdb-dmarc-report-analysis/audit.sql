SET allow_extension_repositories = 'allowed';
CREATE EXTENSION REPOSITORY IF NOT EXISTS query_farm
WITH PREFIX 'https://duckdb-extensions.query.farm';
INSTALL vgi FROM query_farm;
LOAD vgi FROM query_farm;
INSTALL httpfs;
LOAD httpfs;
ATTACH 'dmarc' (TYPE vgi, LOCATION 'github-auto://Query-farm/vgi-dmarc@v0.1.0');

CREATE TEMP TABLE payload AS
SELECT content FROM read_blob('https://raw.githubusercontent.com/Query-farm/vgi-dmarc/v0.1.0/test/fixtures/legacy.xml.gz');
CREATE TEMP TABLE records AS
SELECT r.* FROM payload f, dmarc.main.read_report(f.content) r;
CREATE TEMP TABLE auth AS
SELECT a.* FROM payload f, dmarc.main.read_auth_results(f.content) a;

SELECT source_ip, dmarc_pass, sum(message_count) AS messages
FROM records
WHERE error IS NULL
GROUP BY source_ip, dmarc_pass
ORDER BY messages DESC, source_ip;

SELECT
  (SELECT sum(message_count) FROM records) AS messages,
  (SELECT count(*) FROM auth) AS raw_auth_rows,
  sum(r.message_count) AS sum_after_raw_join
FROM records r
JOIN auth a ON a.report_key = r.report_key
           AND a.document_sha256 = r.document_sha256
           AND a.record_index = r.record_index
           AND a.archive_entry IS NOT DISTINCT FROM r.archive_entry;

SELECT r.source_ip, r.message_count, r.dmarc_pass
FROM records r
WHERE EXISTS (
  SELECT 1 FROM auth a
  WHERE a.report_key = r.report_key
    AND a.document_sha256 = r.document_sha256
    AND a.record_index = r.record_index
    AND a.archive_entry IS NOT DISTINCT FROM r.archive_entry
    AND a.result = 'pass'
)
ORDER BY r.source_ip;
