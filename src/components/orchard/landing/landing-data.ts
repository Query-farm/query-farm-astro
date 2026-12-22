// Data for the Orchard landing page.
// Every figure is computed from the harvested catalog; the only hand-written
// parts are the curated picks and the group mapping, both kept here in one place.

import { workers, categories, getWorker, workersInCategory, showcaseFor, exampleObjects, cloudflareInventory, type Worker } from '../../../data/vgi-workers';
import { languageList } from '../../../lib/vgi-docs';
import { hostedWorker } from '../../../lib/orchard/hostable';
import { assembleWorkers } from '../../../data/vgi-workers/catalog-files';
// The raw harvest: its per-worker `counts` carry aggregates and example_queries, which the
// shared schema (schema.ts) doesn't keep. Read here only for the headline figures.
// Through import.meta.glob (as index.ts does) so TypeScript never infers types for the
// per-worker files (catalog/<repo>.json; vgi-aws alone is ~70 MB). Only `counts` is read,
// so a worker split by schema contributes just its _worker.json.
const catalogFiles = import.meta.glob(['../../../data/vgi-workers/catalog/*.json', '../../../data/vgi-workers/catalog/*/_worker.json'], { eager: true, import: 'default' });
const catalogRaw = {
  workers: assembleWorkers(catalogFiles, '../../../data/vgi-workers/catalog/', false),
} as unknown as { workers: { repo: string; counts?: RawCounts | null }[] };

export const DIR = '/products/orchard/connectors/';
export const workerHref = (slug: string) => `${DIR}${slug}/`;
export const categoryHref = (id: string) => `${DIR}category/${id}/`;

const pick = (slugs: string[]) => slugs.map(getWorker).filter((w): w is Worker => Boolean(w));

type RawCounts = Partial<Record<'tables' | 'views' | 'table_functions' | 'scalar_functions' | 'aggregates' | 'example_queries', number>>;

// ── Headline stats ─────────────────────────────────────────────────────────
const sum = (f: (w: Worker) => number) => workers.reduce((n, w) => n + f(w), 0);
const rawCounts = new Map(catalogRaw.workers.map(r => [r.repo, r.counts ?? {}]));
const c = (w: Worker): RawCounts => rawCounts.get(w.repo) ?? {};
const languageCounts = Object.entries(
  workers.reduce<Record<string, number>>((m, w) => ((m[w.language] = (m[w.language] ?? 0) + 1), m), {}),
).sort((a, b) => b[1] - a[1]);

export const stats = {
  connectors: workers.length,
  tables: sum(w => c(w).tables ?? 0),
  views: sum(w => c(w).views ?? 0),
  tableFunctions: sum(w => c(w).table_functions ?? 0),
  scalarFunctions: sum(w => c(w).scalar_functions ?? 0),
  aggregates: sum(w => c(w).aggregates ?? 0),
  exampleQueries: sum(w => c(w).example_queries ?? 0),
  /** Same rule as the directory's "no credentials" filter (?access=offline) and the card badge. */
  noKey: workers.filter(w => !w.facets.needsCredentials).length,
  needsKey: workers.filter(w => w.facets.needsCredentials).length,
  languages: languageCounts,
};
export const objectTotal = stats.tables + stats.views + stats.tableFunctions + stats.scalarFunctions + stats.aggregates;
export const fmt = (n: number) => n.toLocaleString('en-US');

// ── Hero search ────────────────────────────────────────────────────────────
export const searchExamples = ['Stripe invoices', 'NBA box scores', 'ETF holdings', 'Sigma rules', 'PDF text', 'IBAN', 'weather forecast', 'Kubernetes pods', 'prediction markets', 'CVE'];

// ── Breadth marquee: well-known names, our own Phosphor icons (no brand marks) ──
const MARQUEE_A = ['stripe', 'salesforce', 'github', 'jira', 'notion', 'datadog', 'sentry', 'okta', 'google-analytics', 'databricks', 'kubernetes', 'cloudflare', 'slack', 'linear', 'tableau', 'prometheus'];
const MARQUEE_B = ['anthropic', 'yfinance', 'kalshi', 'polymarket', 'nba', 'f1', 'mlb', 'nfl', 'soccer', 'open-meteo', 'overture-maps', 'earthquakes', 'wikipedia', 'fred', 'hackernews', 'bluesky', 'cve', 'tika'];
export const marqueeRows = [pick(MARQUEE_A), pick(MARQUEE_B)];

// ── Console tabs: connectors with a captured, table-shaped showcase result ──
const CONSOLE_CANDIDATES = ['yfinance', 'nba', 'tika', 'sigma', 'polymarket', 'f1', 'open-meteo', 'color'];
export const consoleTabs = pick(CONSOLE_CANDIDATES)
  .map(w => ({ w, show: showcaseFor(w) }))
  .filter((x): x is { w: Worker; show: NonNullable<ReturnType<typeof showcaseFor>> } => Boolean(x.show))
  .slice(0, 5);

// ── Browse by group: the 24 taxonomy categories folded into 8 tiles ─────────
// The ONE place the mapping lives. Every category must appear exactly once
// (checked below, so a new taxonomy category fails the build instead of vanishing).
export const GROUPS = [
  { id: 'markets', name: 'Markets & Money', icon: 'ph:chart-line-up', categories: ['finance', 'economy'], pitch: 'Quotes, ETF holdings, prediction markets and central-bank statistics.', examples: ['yfinance', 'kalshi', 'polymarket', 'fred', 'etf-ishares'] },
  { id: 'sports', name: 'Sports', icon: 'ph:trophy', categories: ['sports'], pitch: 'Scores, standings, box scores and play-by-play across leagues.', examples: ['nba', 'f1', 'mlb', 'nfl', 'soccer'] },
  { id: 'public', name: 'Public & World Data', icon: 'ph:globe-hemisphere-west', categories: ['civic', 'web', 'geo', 'weather', 'science'], pitch: 'Government, weather, maps, news and research: open data, no account needed.', examples: ['open-meteo', 'us-congress', 'wikipedia', 'geocode', 'un'] },
  { id: 'business', name: 'Business & SaaS Apps', icon: 'ph:storefront', categories: ['saas', 'business', 'google'], pitch: 'The apps your team runs on, queried with your own credentials.', examples: ['stripe', 'salesforce', 'github', 'jira', 'notion'] },
  { id: 'cloud', name: 'Cloud, Data & Ops', icon: 'ph:hard-drives', categories: ['infra', 'cloud', 'observability', 'pipelines', 'metadata', 'enterprise'], pitch: 'Infrastructure, observability, pipelines, catalogs and message buses.', examples: ['kubernetes', 'datadog', 'databricks', 'cloudflare', 'airbyte'] },
  { id: 'ai', name: 'AI, ML & Statistics', icon: 'ph:brain', categories: ['ai', 'analytics'], pitch: 'LLMs, embeddings, forecasting and machine learning as SQL functions.', examples: ['llm', 'anthropic', 'embed', 'scikit-learn', 'statsmodels'] },
  { id: 'security', name: 'Security & Forensics', icon: 'ph:shield-check', categories: ['security'], pitch: 'Detection rules, malware scanning, CVEs and forensic artefacts.', examples: ['sigma', 'yara', 'cve', 'evtx', 'threatintel'] },
  { id: 'files', name: 'Files, Formats & SQL Toolkit', icon: 'ph:file-code', categories: ['formats', 'documents', 'quality', 'devtools'], pitch: 'Parse documents and binary formats; validate, convert and clean values.', examples: ['tika', 'pdf', 'conform', 'units', 'color'] },
] as const;

/**
 * The best-known connectors, most recognisable first: the group tiles' examples, then
 * both marquee rows. Category share cards (src/lib/orchard/og.ts) take their named
 * connectors from this order.
 */
export const RECOGNISABLE_CONNECTORS: string[] = [...new Set([...GROUPS.flatMap(g => g.examples), ...MARQUEE_A, ...MARQUEE_B])];

{
  const mapped = GROUPS.flatMap(g => g.categories as readonly string[]);
  const missing = categories.filter(cat => !mapped.includes(cat.id)).map(cat => cat.id);
  const unknown = mapped.filter(id => !categories.some(cat => cat.id === id));
  if (missing.length || unknown.length) {
    throw new Error(`Orchard landing groups out of sync with taxonomy: missing ${missing.join(', ') || '-'}; unknown ${unknown.join(', ') || '-'}`);
  }
}

export const groupTiles = GROUPS.map(g => {
  const members = new Set(g.categories.flatMap(id => workersInCategory(id).map(w => w.slug)));
  const cats = g.categories
    .map(id => ({ id, name: categories.find(cat => cat.id === id)!.name, count: workersInCategory(id).length }))
    .filter(cat => cat.count > 0);
  // The tile's own link: the group's largest category (the directory filters one category at a time).
  const lead = [...cats].sort((a, b) => b.count - a.count)[0];

  return { ...g, count: members.size, cats, href: lead ? categoryHref(lead.id) : DIR, examples: pick([...g.examples]) };
});

// ── Audience strip ──────────────────────────────────────────────────────────
export const audiences = [
  { id: 'analysts', name: 'Analysts', icon: 'ph:chart-bar', line: 'Economic data and the SaaS tools you report on.', href: categoryHref('economy') },
  { id: 'quants', name: 'Quants', icon: 'ph:chart-line-up', line: 'Markets, ETFs and prediction markets.', href: categoryHref('finance') },
  { id: 'security', name: 'Security teams', icon: 'ph:shield-check', line: 'Detection, forensics and threat intel.', href: categoryHref('security') },
  { id: 'data_engineers', name: 'Data engineers', icon: 'ph:flow-arrow', line: 'Pipelines, catalogs and message buses.', href: categoryHref('pipelines') },
  { id: 'builders', name: 'Builders', icon: 'ph:code', line: `Write a worker in ${languageList()}.`, href: '/vgi/docs/' },
];

// ── Card helpers ─────────────────────────────────────────────────────────────
/** A few table / function names worth showing on a card: the ones its showcase and example
 *  queries actually use (the catalog's own picks), topped up from the catalog; skips all_* twins. */
export function featuredNames(w: Worker, n = 3): string[] {
  const out: string[] = [];
  const add = (name: string) => {
    if (out.length < n && !name.startsWith('all_') && !out.includes(name)) out.push(name);
  };
  const queries = [showcaseFor(w)?.sql, ...w.example_queries.map(e => e.sql)].filter((q): q is string => Boolean(q));
  for (const q of queries.slice(0, 30)) {
    for (const o of exampleObjects(w, q)) add(o.name);
    if (out.length >= n) return out;
  }
  for (const o of w.objects) add(o.name);
  return out;
}

export function depthLine(w: Worker): string {
  const t = w.totals.tables;
  const f = w.totals.functions + w.totals.tableFunctions + w.totals.macros;
  return [t && `${t} ${t === 1 ? 'table' : 'tables'}`, f && `${f} ${f === 1 ? 'function' : 'functions'}`].filter(Boolean).join(' · ');
}

export const isHosted = (w: Worker) => Boolean(hostedWorker(w.repo));

// ── Runnable in Haybarn WASM ────────────────────────────────────────────────
// Query.Farm-hosted (Cloudflare) workers the in-page Run button attaches over HTTPS:
// every inventory.toml entry with a `cloudflare` URL.
export const HAYBARN_WASM_LOCATIONS: Record<string, string> = Object.fromEntries(cloudflareInventory.map(e => [e.slug, e.cloudflare]));
