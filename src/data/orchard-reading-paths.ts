// Reading order for the existing "Try another tutorial" card. Each path starts
// with a concrete task and continues into related questions about the same data.
const paths = [
  ['yahoo-finance-history', 'stock-moving-average', 'weekly-ohlc', 'monthly-stock-returns', 'compare-stock-performance', 'stock-drawdown', 'unusual-trading-volume'],
  ['stock-market-holidays', 'trading-session-gaps', 'nyse-early-close', 'portfolio-quotes', 'etf-holdings', 'euro-dollar-exchange-rate'],
  ['bls-survey-search', 'unemployment-rate', 'metro-nursing-wages', 'cpi-inflation', 'treasury-interest-rates', 'treasury-debt-changes'],
  ['search-console-ctr', 'search-console-keyword-cannibalization', 'search-console-weekly-clicks', 'ga4-search-console-daily', 'ga4-traffic-sources', 'ga4-landing-engagement', 'ga4-event-counts'],
  ['xml-sitemap-urls', 'open-graph-metadata', 'browser-share', 'bot-traffic'],
  ['github-language-breakdown', 'github-issue-triage', 'github-pull-request-cycle-time', 'github-actions-failure-rate', 'github-release-cadence'],
  ['hacker-news-domains', 'hacker-news-discussions', 'rss-to-sql', 'rss-deduplication', 'wikipedia-title-match'],
  ['fix-mojibake', 'text-language-detection', 'rag-text-chunking', 'token-budget', 'workers-ai-tokens'],
  ['iso-week-year', 'business-days-between-dates', 'weekend-reminders', 'ics-calendar-overlap', 'weather-time-zones'],
  ['city-geocoding', 'country-code-check', 'weather-station-nearest', 'buoy-grid', 'tide-station-map', 'tide-high-low'],
  ['berlin-temperature-range', 'hourly-rain-forecast', 'rainfall-streaks', 'historical-weather-monthly', 'weather-rolling-average', 'daylight-hours', 'air-quality-hourly'],
  ['daily-earthquakes', 'earthquake-weekly-counts', 'earthquake-distance', 'earthquake-geojson'],
  ['f1-points-gap', 'premier-league-table', 'pivot-nba-standings', 'unpivot-nfl-scores', 'nhl-close-games', 'mlb-win-percentage'],
  ['cloudflare-d1-schema', 'mongodb-objectid-timestamp', 'gzip-vs-zstd', 'dlt-incremental-audit', 'airbyte-registry-coverage'],
  ['grafana-dashboard-folders', 'color-contrast'],
];

export const nextOrchardTutorial = new Map<string, string>();
for (const path of paths) {
  path.forEach((slug, i) => nextOrchardTutorial.set('duckdb-' + slug, 'duckdb-' + path[(i + 1) % path.length]));
}
