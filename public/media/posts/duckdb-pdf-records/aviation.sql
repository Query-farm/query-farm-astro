-- https://rosap.ntl.bts.gov/view/dot/84113/dot_84113_DS1.pdf

-- https://asrs.arc.nasa.gov/docs/rpsts/upsets.pdf
CREATE EXTENSION REPOSITORY IF NOT EXISTS query.farm;
INSTALL AND LOAD vgi FROM query.farm;

ATTACH 'january.pdf' AS flights (
  TYPE vgi,
  LOCATION 'uvx --python 3.14 --from https://github.com/Query-farm/vgi-pdf-catalog/releases/download/v0.2.2/vgi_pdf_catalog_worker-0.2.2-py3-none-any.whl vgi-pdf-catalog-worker'
);
ATTACH 'upsets.pdf' AS safety (
  TYPE vgi,
  LOCATION 'uvx --python 3.14 --from https://github.com/Query-farm/vgi-pdf-catalog/releases/download/v0.2.2/vgi_pdf_catalog_worker-0.2.2-py3-none-any.whl vgi-pdf-catalog-worker'
);

SELECT 'DOT' AS source, page_count, table_count, pages_without_text
FROM flights.document
UNION ALL
SELECT 'NASA', page_count, table_count, pages_without_text
FROM safety.document
ORDER BY source;

SELECT page, table_no, label
FROM flights.find_tables('flight cancellations')
ORDER BY page;

CREATE TEMP TABLE carriers AS
SELECT carrier1 AS airline,
       flight_operations_scheduled AS scheduled,
       flight_operations_cancelled AS cancelled,
       _page, _row
FROM flights.read_table('Table 6A', layout := 'report');

SELECT airline, scheduled, cancelled,
       round(100.0 * cancelled / scheduled, 2) AS pct
FROM carriers
ORDER BY cancelled / scheduled DESC, airline
LIMIT 3;

SELECT count(*) AS carriers, sum(scheduled) AS scheduled,
       sum(cancelled) AS cancelled
FROM carriers;

SELECT col_no, value, viewer_url
FROM flights.cells
WHERE page = 27 AND table_no = 1
  AND row_no = (SELECT _row FROM carriers WHERE airline = 'PSA AIRLINES')
  AND col_no IN (4, 6)
ORDER BY col_no;

SELECT kind, records, starts_with
FROM safety.record_types;

SELECT acn, _page, date
FROM safety.records.entry
WHERE acn = '2081933'
ORDER BY _page;

CREATE TEMP TABLE headers AS
SELECT acn, date AS report_month, _page, _validation
FROM safety.read_records(
  starts_with := 'ACN', ends_with := 'Date',
  columns := {'ACN': 'VARCHAR', 'Date': 'VARCHAR'}
);

SELECT _validation, count(*) AS headings,
       count(report_month) AS dated, count(DISTINCT acn) AS ids
FROM headers
GROUP BY _validation
ORDER BY _validation;

SELECT acn, count(*) AS headings, count(report_month) AS dated
FROM headers
GROUP BY acn
HAVING count(*) <> 2 OR count(report_month) <> 1;

SELECT acn, report_month, _page
FROM headers
WHERE report_month IS NOT NULL AND _validation = 'native'
ORDER BY _page
LIMIT 3;

SELECT left(report_month, 4) AS year, count(*) AS reports
FROM headers
WHERE report_month IS NOT NULL AND _validation = 'native'
GROUP BY year
ORDER BY year;

SELECT page, line_no, text
FROM safety.lines
WHERE text LIKE 'ACN: 2081933%'
ORDER BY page;
