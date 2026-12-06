SET allow_extension_repositories = 'allowed';
CREATE EXTENSION REPOSITORY IF NOT EXISTS query_farm
WITH PREFIX 'https://duckdb-extensions.query.farm';
INSTALL vgi FROM query_farm;
LOAD vgi FROM query_farm;
INSTALL httpfs;
LOAD httpfs;
ATTACH 'sitemap' (TYPE vgi, LOCATION 'github-auto://Query-farm/vgi-sitemap@v0.1.0');

CREATE TEMP TABLE observed AS
SELECT * FROM sitemap.main.parse('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://example.test/a</loc></url><url><loc>https://example.test/a</loc></url><url><loc>https://example.test/b</loc></url></urlset>');
CREATE TEMP TABLE traffic(url, clicks) AS VALUES
  ('https://example.test/a', 80), ('https://example.test/c', 20);

WITH urls AS (
  SELECT loc, count(*) AS occurrences
  FROM observed
  WHERE kind = 'url'
  GROUP BY loc
)
SELECT coalesce(u.loc, t.url) AS url,
       coalesce(u.occurrences, 0) AS sitemap_entries,
       coalesce(t.clicks, 0) AS clicks
FROM urls u
FULL JOIN traffic t ON u.loc = t.url
ORDER BY url;

SELECT error, count(*) AS affected_rows FROM observed WHERE error IS NOT NULL GROUP BY error ORDER BY error;
