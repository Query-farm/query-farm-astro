// Every example on the Orchard landing picker: one-connector LATERAL/scalar examples and
// cross-connector joins. Function, argument and column names are checked against the
// harvested catalogs (src/data/vgi-workers/catalog/<repo>.json).
export type Shape = 'table' | 'scalar' | 'join';
export interface Example { id: string; kind: 'single' | 'join'; shape: Shape; label: string; question: string; workers: string[]; yours?: string; fetches?: string; gives?: string; answer?: string; note?: string; live?: boolean; sql: string; }

export const examples: Example[] = [
  { id: "portfolio", kind: 'single', shape: 'table', label: "Finance", question: "Value a portfolio at the latest close", workers: ["yfinance"], yours: "portfolio — ticker, shares", fetches: "the latest closing price for each ticker", gives: "what each holding is worth now",
    sql: `SELECT p.ticker, p.shares, h.close,
       p.shares * h.close AS value
FROM portfolio p,
     LATERAL yfinance.main.history(p.ticker, range := '1d') h
ORDER BY value DESC;` },
  { id: "weather", kind: 'single', shape: 'table', label: "Weather", question: "Tomorrow's forecast for every office", workers: ["open-meteo"], yours: "offices — city, lat, lon", fetches: "a two-day forecast at each office's coordinates", gives: "tomorrow's high and rainfall, office by office",
    sql: `SELECT o.city, d.temperature_2m_max, d.precipitation_sum
FROM offices o,
     LATERAL open_meteo.main.forecast_daily(
       o.lat, o.lon, forecast_days := 2, timezone := 'auto') d
WHERE d.date = current_date + 1;` },
  { id: "github", kind: 'single', shape: 'table', label: "DevOps", question: "Health of every repo you depend on", workers: ["github"], yours: "dependencies — repo", fetches: "each repository's stars, open issues and last push", gives: "archived or stale dependencies at the top",
    sql: `SELECT d.repo, r.stargazers_count, r.open_issues_count,
       r.pushed_at, r.is_archived
FROM dependencies d,
     LATERAL github.main.repo(d.repo) r
ORDER BY r.is_archived DESC, r.pushed_at;` },
  { id: "threat", kind: 'single', shape: 'table', label: "Security", question: "Score every IP in your auth logs", workers: ["threatintel"], yours: "auth_logs.parquet — ip, …", fetches: "a reputation score for each distinct IP", gives: "only the IPs known to be malicious, with attempt counts",
    sql: `SELECT l.ip, l.attempts, r.score, r.categories
FROM (SELECT ip, count(*) AS attempts
      FROM 'auth_logs.parquet' GROUP BY ip) l,
     LATERAL threatintel.main.reputation(l.ip) r
WHERE r.malicious;` },
  { id: "geocode", kind: 'single', shape: 'scalar', label: "Offline", question: "Country and time zone for every order — no API calls", workers: ["geocode"], yours: "orders — order_id, lat, lon", fetches: "country and time zone, computed locally (no network)", gives: "every order labelled with where and when it happened",
    sql: `SELECT o.order_id,
       geocode.main.country_code(o.lat, o.lon) AS country,
       geocode.main.timezone(o.lat, o.lon)     AS tz
FROM orders o;` },
  { id: "join-sports", kind: 'join', shape: 'join', label: "Sports", question: "Will it rain at the next Grand Prix?", workers: ['f1', 'open-meteo'], answer: "Formula 1 gives this season’s races and each circuit’s coordinates; Open-Meteo forecasts race day at that exact spot.",
    sql: `SELECT s.race_name, s.race_date, c.locality,
       f.precipitation_sum, f.precipitation_hours, f.temperature_2m_max
FROM f1.main.schedule(year(current_date)) s
JOIN f1.main.circuits(year(current_date)) c USING (circuit_id),
     LATERAL open_meteo.main.forecast_daily(
       c.latitude, c.longitude, forecast_days := 16) f
WHERE f.date = s.race_date
ORDER BY s.race_date;` },
  { id: "join-science", kind: 'join', shape: 'join', label: "Science", question: "What are conditions like at today’s strongest earthquakes?", workers: ['earthquakes', 'open-meteo'], answer: "Earthquakes lists the latest USGS events with coordinates; Open-Meteo reports the weather right now at each one — the first thing a response team asks.", note: "Both connectors are serverless demos, so this one needs nothing but the ATTACHes.", live: true,
    sql: `SELECT q.time, q.mag, q.place,
       w.temperature_2m, w.precipitation, w.wind_speed_10m
FROM earthquakes.main.recent q,
     LATERAL open_meteo.main.forecast_current(q.latitude, q.longitude) w
WHERE q.mag >= 5
ORDER BY q.time DESC
LIMIT 10;` },
  { id: "join-security", kind: 'join', shape: 'join', label: "Security", question: "Which of our dependencies have advisories — and are they still maintained?", workers: ['cve', 'github'], answer: "Start from your own dependency list; OSV returns known advisories for each package, and GitHub says whether its repository is archived or quiet.",
    sql: `SELECT d.package, v.id AS advisory, v.database_severity,
       r.pushed_at, r.is_archived
FROM dependencies d,
     LATERAL cve.main.osv_query(d.ecosystem, d.package) v,
     LATERAL github.main.repo(d.repo) r
ORDER BY r.is_archived DESC, r.pushed_at;` },
  { id: "join-markets", kind: 'join', shape: 'join', label: "Markets", question: "Do two prediction markets agree on the same bet?", workers: ['kalshi', 'polymarket', 'yfinance'], answer: "The same “will Bitcoin be above $X?” question priced on Kalshi and Polymarket, next to Yahoo Finance’s spot price — the gap is the disagreement.",
    sql: `-- "Will Bitcoin be above $X?" — priced on two exchanges, next to spot.
WITH spot AS (
  SELECT regular_market_price AS btc_usd
  FROM yfinance.main.quote('BTC-USD')
),
kalshi AS (
  SELECT floor_strike AS strike,
         (yes_bid_dollars + yes_ask_dollars) / 2 AS kalshi_yes
  FROM kalshi.main.markets('KXBTCD', status => 'open')
  WHERE strike_type = 'greater'
),
poly AS (
  SELECT TRY_CAST(replace(regexp_extract(m.question, '\\$([0-9,]+)', 1), ',', '') AS DOUBLE) AS strike,
         o.price AS poly_yes
  FROM (SELECT event_id FROM polymarket.main.search('bitcoin above') LIMIT 1) e,
       LATERAL polymarket.main.event_markets(e.event_id) m,
       LATERAL (SELECT unnest(m.outcomes, recursive := true)) o
  WHERE o.outcome = 'Yes'
)
SELECT p.strike, s.btc_usd,
       round(k.kalshi_yes, 3)              AS kalshi_yes,
       round(p.poly_yes, 3)                AS polymarket_yes,
       round(p.poly_yes - k.kalshi_yes, 3) AS gap
FROM poly p
ASOF JOIN kalshi k ON p.strike >= k.strike   -- nearest Kalshi strike at or below
CROSS JOIN spot s
ORDER BY abs(gap) DESC;` },
];
