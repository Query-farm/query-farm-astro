// Connectors Query.Farm runs on Cloudflare Workers (inventory.toml `cloudflare`), ready to
// run in the page with Haybarn WASM: the ATTACH to the hosted URL, any setup the query
// needs, and the query itself (the worker's showcase query unless overridden here).
//
// A worker shows up here as soon as inventory.toml names its URL; until its catalog is
// harvested it has no connector page, so `worker` / `href` / `result` are undefined and
// callers fall back to the name, icon and blurb below.

import { cloudflareInventory, getWorker, sampleResult, showcaseQuery, starterQuery, workerName, type SampleResult, type Worker } from './index';
import { workerIcons } from './icons.mjs';

/** Statements run before the ATTACH, for queries that need them. Overture's worker hands
 *  DuckDB the public S3 GeoParquet to read itself (as the /vgi/ map tab does). */
const SETUP: Record<string, string[]> = {
  'overture-maps': ["SET s3_region = 'us-west-2'", 'INSTALL httpfs', 'LOAD httpfs'],
};

/** Card copy for workers the directory hasn't harvested yet. */
const FALLBACK_BLURB: Record<string, string> = {
  earthquakes: 'USGS earthquakes — the live 30-day feed and the full historical catalog',
  'overture-maps': 'Overture Maps — buildings, places, roads and boundaries, read straight from the open GeoParquet release',
  yfinance: 'Yahoo Finance price history, quotes and symbol search',
  'open-meteo': 'Open-Meteo weather — forecasts, history, air quality, marine, flood and climate data',
};

export interface WasmDemo {
  slug: string;
  repo: string;
  name: string;
  icon: string;
  blurb: string;
  catalog: string;
  /** The Cloudflare Workers URL the ATTACH points at. */
  location: string;
  demo: boolean;
  title: string | null;
  /** The query as shown (without setup or ATTACH). */
  sql: string;
  /** What Run executes, in order: setup, ATTACH, the query. */
  statements: string[];
  /** Setup + ATTACH + query, as one copyable script. */
  script: string;
  worker?: Worker;
  href?: string;
  result?: SampleResult;
}

/** The ATTACH for a Cloudflare-hosted demo worker (inventory.toml URL), or undefined. */
export function hostedAttach(slug: string): string | undefined {
  const inv = cloudflareInventory.find(e => e.slug === slug);
  if (!inv) return undefined;
  const catalog = getWorker(slug)?.catalog ?? inv.catalog;
  return `ATTACH '${catalog}' AS ${catalog} (TYPE vgi, LOCATION '${inv.cloudflare}')`;
}
/** Setup statements a demo's queries need before the ATTACH (e.g. Overture's S3 region). */
export const setupFor = (slug: string): string[] => SETUP[slug] ?? [];

const semi = (s: string) => (/;\s*$/.test(s) ? s.trim() : `${s.trim()};`);
const bare = (s: string) => s.trim().replace(/;\s*$/, '');

export function wasmDemoFor(slug: string): WasmDemo | undefined {
  const inv = cloudflareInventory.find(e => e.slug === slug);
  if (!inv) return undefined;
  const worker = getWorker(slug);
  const show = showcaseQuery(slug);
  const sql = show?.sql ?? (worker && starterQuery(worker));
  if (!sql) return undefined;
  const catalog = worker?.catalog ?? inv.catalog;
  const attach = hostedAttach(slug)!;
  const setup = SETUP[slug] ?? [];
  return {
    slug,
    repo: inv.repo,
    name: worker?.name ?? workerName(slug),
    icon: worker?.icon ?? (workerIcons as Record<string, string>)[slug] ?? 'ph:cube',
    blurb: worker?.blurb ?? FALLBACK_BLURB[slug] ?? '',
    catalog,
    location: inv.cloudflare,
    demo: inv.demo,
    title: show?.title ?? null,
    sql,
    statements: [...setup, attach, bare(sql)],
    script: [...setup.map(semi), semi(attach), '', semi(sql)].join('\n'),
    worker,
    href: worker ? `/products/orchard/connectors/${slug}/` : undefined,
    result: worker ? sampleResult(worker, sql) : undefined,
  };
}

/** Every Cloudflare-hosted connector with a runnable query: listed connectors first, then A–Z. */
export const wasmDemos: WasmDemo[] = cloudflareInventory
  .map(e => wasmDemoFor(e.slug))
  .filter((d): d is WasmDemo => Boolean(d))
  .sort((a, b) => Number(Boolean(b.worker)) - Number(Boolean(a.worker)) || a.name.localeCompare(b.name));
