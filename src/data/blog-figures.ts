import type { BarRow, BarSeries } from '../components/charts/chart-types';

/**
 * Figures for blog posts, used as lead visuals or embedded in the article.
 *
 * A post's hero is its own measured data, drawn — not a social share card
 * cropped into a thumbnail. Every number here is transcribed from a table that
 * already appears in the post body, so the figure and the prose can never drift;
 * the table below the figure remains the source of truth and the accessible
 * view. Posts with no quantitative data get no entry and fall back to the topic
 * panel — we do not invent a chart to fill a slot.
 *
 * Colours are validated with the data-viz skill's checker against the #f7f3ea
 * surface, never picked by eye. The two-series pair (sun-500 #c08e2f, and
 * #446f22 — field-700 nudged over the chroma floor) clears CVD separation at
 * ΔE 14.3 protan. Re-run the validator before adding a new pair.
 */
export interface BlogFigure {
  title: string;
  subtitle?: string;
  rowHeader: string;
  series: BarSeries[];
  rows: BarRow[];
  noteLabel?: string;
  source?: string;
  precision?: number;
  /** See BarTable's layout prop. */
  layout?: 'columns' | 'grouped';
  valueHeader?: string;
  /** Short label under the card sparkline. */
  sparkLabel: string;
  /** How many rows the card sparkline shows. */
  sparkRows?: number;
}

const HAYBARN = '#c08e2f';
const REFERENCE = '#446f22';

export const BLOG_FIGURES: Record<string, BlogFigure> = {
  'diva-plus-plus-parquet-range-filters': {
    title: 'The same narrow URL query on four Parquet layouts',
    subtitle: 'Median local time in milliseconds, including index lookup. Lower is faster.',
    rowHeader: 'Layout',
    series: [
      { label: 'DuckDB', color: REFERENCE, unit: ' ms' },
      { label: 'Diva++', color: HAYBARN, unit: ' ms' },
    ],
    layout: 'grouped',
    valueHeader: 'Query time',
    precision: 1,
    rows: [
      { label: 'Two originals', values: [64.9, 70.8] },
      { label: 'Source order', values: [113.9, 58.1] },
      { label: 'Sorted by URL', values: [3.4, 5.7] },
      { label: 'Sorted, smaller groups', values: [10.7, 16.0] },
    ],
    source: 'ClickBench, two million rows. DuckDB 2.0.0, one thread, 15 timings per method per layout.',
    sparkLabel: 'Narrow URL range queries in milliseconds',
    sparkRows: 4,
  },

  'bitfilters-filter-research': {
    title: 'BuRR and Binary Fuse at one million keys',
    subtitle:
      'Ratios relative to Binary Fuse 8; lower is better. One million distinct keys, 8-bit fingerprints, C++ core benchmark.',
    rowHeader: 'Measurement',
    series: [
      { label: 'Binary Fuse', color: REFERENCE, unit: '×' },
      { label: 'BuRR', color: HAYBARN, unit: '×' },
    ],
    layout: 'grouped',
    valueHeader: 'Relative to Binary Fuse = 1',
    precision: 2,
    rows: [
      { label: 'Filter payload', values: [1, 1003557 / 1130524] },
      { label: 'Construction time', values: [1, 0.143020458 / 0.0255085] },
      { label: 'Absent lookup time', values: [1, 21.8170694 / 1.8270512] },
    ],
    source:
      'Apple M3, one thread, three-trial medians. BuRR fast configuration with std::sort. SQL input collection is excluded.',
    sparkLabel: 'BuRR cost relative to Binary Fuse',
    sparkRows: 3,
  },

  'lindel-duckdb-2-curve-keys': {
    title: 'Sorting by a Hilbert key made box queries 2.5× faster',
    subtitle:
      'Plain coordinate filter over 20 million random points in 100,000-row groups, before and after sorting by hilbert_encode(x, y). Median time; lower is better.',
    rowHeader: 'Query',
    series: [
      { label: 'Random order', color: REFERENCE, unit: ' ms' },
      { label: 'Hilbert-sorted', color: HAYBARN, unit: ' ms' },
    ],
    noteLabel: 'Row groups read',
    precision: 0,
    rows: [
      { label: 'Parquet, small box', values: [20, 8], note: '200 → 2' },
      { label: 'Parquet, large box', values: [20, 8], note: '200 → 7' },
      { label: 'Native table, small box', values: [6, 2], note: 'zone maps' },
      { label: 'Native table, large box', values: [6, 3], note: 'zone maps' },
    ],
    source:
      'AWS c6g.12xlarge, 16 threads, median of five runs in a warm session. Row groups overlapping the box from parquet_metadata().',
    sparkLabel: 'Box query time, random vs Hilbert-sorted',
    sparkRows: 2,
  },

  'one-query-one-arrow-stream-adbc-duckdb-2': {
    title: 'DuckDB finished these PostgreSQL queries 10–11× faster',
    subtitle:
      'Whole-query pushdown returned the finished result through ADBC instead of transferring rows for DuckDB to process locally. Median wall-clock time; lower is better.',
    rowHeader: 'Workload',
    series: [
      { label: 'Pushdown (ms)', color: REFERENCE, unit: ' ms' },
      { label: 'Local plan (ms)', color: HAYBARN, unit: ' ms' },
    ],
    noteLabel: 'Result',
    precision: 0,
    rows: [
      { label: 'Grouped aggregate', values: [369, 3702], note: 'Pushdown 10.0× faster' },
      { label: 'Selective join + aggregate', values: [187, 2131], note: 'Pushdown 11.4× faster' },
    ],
    source:
      'Median of nine interleaved runs after one warm-up. DuckDB and PostgreSQL ran on the same AWS Graviton host; see the reproduction appendix.',
    sparkLabel: 'Pushdown versus local query time',
    sparkRows: 2,
  },

  'duckdb-community-extensions-distribution': {
    title: 'One extension, built nine ways',
    subtitle:
      'Median wall-clock build time per platform, in minutes. Lower is better. Sorted by the gap between the two.',
    rowHeader: 'Platform',
    series: [
      { label: 'Haybarn', color: HAYBARN, unit: ' min' },
      { label: 'DuckDB community-extensions', color: REFERENCE, unit: ' min' },
    ],
    noteLabel: 'Ratio',
    precision: 1,
    rows: [
      { label: 'Windows x64 (MinGW)', values: [7.2, 24.5], note: '3.4×' },
      { label: 'Wasm (MVP)', values: [2.0, 6.8], note: '3.4×' },
      { label: 'Wasm (EH)', values: [2.1, 6.9], note: '3.3×' },
      { label: 'Wasm (threads)', values: [2.2, 6.9], note: '3.1×' },
      { label: 'Windows x64', values: [3.7, 8.2], note: '2.2×' },
      { label: 'Linux x64', values: [3.0, 6.2], note: '2.1×' },
      { label: 'Linux ARM64', values: [3.0, 5.5], note: '1.8×' },
      { label: 'macOS ARM64', values: [2.0, 3.2], note: '1.6×' },
      { label: 'macOS x64', values: [2.1, 3.1], note: '1.5×' },
    ],
    source:
      'Haybarn CI (GitHub organization webhooks, snapshotted to DuckDB) and the GitHub Actions REST API for duckdb/community-extensions. Build time excludes queue wait. See Methodology.',
    sparkLabel: 'Build minutes per platform',
    sparkRows: 5,
  },

  'duckdb-wasm-startup-time': {
    title: 'Ready to query, with six extensions loaded',
    subtitle:
      'Seconds from the page starting until icu, autocomplete, spatial, iceberg, grainlift and ducklake are all loaded, over the real CDN. Median of five fresh browsers; lower is better.',
    rowHeader: 'Build',
    series: [
      { label: 'Baseline (rc2)', color: REFERENCE, unit: ' s' },
      { label: 'rc6 with prefetch', color: HAYBARN, unit: ' s' },
    ],
    layout: 'grouped',
    valueHeader: 'Seconds until all six are loaded',
    noteLabel: 'Speedup',
    precision: 1,
    rows: [
      { label: 'Multithreaded', values: [6.846, 2.257], note: '3.0× faster' },
      { label: 'Single-threaded', values: [5.395, 2.017], note: '2.7× faster' },
    ],
    source:
      'Headless Chromium 156 on an AWS c6g.12xlarge, five interleaved runs per build, each in a fresh browser. See Methodology.',
    sparkLabel: 'Seconds to six extensions loaded',
    sparkRows: 2,
  },

  'testing-duckdb-wasm-extensions': {
    title: '124 community extensions, run in a browser',
    subtitle:
      'Outcome of executing each extension’s own test suite against a WASM build. 58 passed; the rest failed or could not be run at all.',
    rowHeader: 'Outcome',
    // One series: the row label carries identity, so colour is not an identity
    // channel here and a six-hue status ramp would be both unnecessary and
    // unvalidatable against this palette.
    series: [{ label: 'Extensions', color: REFERENCE }],
    noteLabel: 'Share',
    precision: 0,
    rows: [
      { label: 'pass', values: [58], note: '47%' },
      { label: 'fail', values: [43], note: '35%' },
      { label: 'skip', values: [9], note: '7%' },
      { label: 'not-deployed', values: [8], note: '6%' },
      { label: 'no-tests', values: [5], note: '4%' },
      { label: 'crash', values: [1], note: '1%' },
    ],
    source: 'Survey of 124 DuckDB community extensions. Shares are of the 124 surveyed and are rounded.',
    sparkLabel: '124 extensions by outcome',
    sparkRows: 4,
  },
};

export function blogFigure(slug: string): BlogFigure | undefined {
  return BLOG_FIGURES[slug];
}
