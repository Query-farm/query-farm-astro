// The outcome headline on a connector's share card: "Query Yahoo Finance from
// DuckDB — live" for connectors that call an outside service when you query
// them, "Use Apache Tika in DuckDB SQL" for ones that compute on your own
// rows and files. "Live" is a claim, so it is decided from declared data, in
// this order (first match wins):
//
//   1. LIVE_OVERRIDES — curated exceptions, each with its reason.
//   2. Declared secret types: a connector that takes an API key or token talks
//      to a service (every secret-declaring connector does: SaaS, LLM APIs, SNMP
//      devices…).
//   3. A Query.Farm Cloudflare deployment: those are the hosted public-data demos.
//   4. The primary category: SERVICE_CATEGORIES fetch at query time; everything
//      else (formats, documents, validation, statistics/ML, maps math, devtools,
//      security parsers, science) computes locally.

/** Categories whose connectors read a remote service or API at query time. */
export const SERVICE_CATEGORIES = new Set([
  // Public data
  'sports', 'finance', 'civic', 'economy', 'web', 'weather',
  // Your systems & SaaS
  'saas', 'business', 'pipelines', 'metadata', 'observability', 'infra', 'cloud', 'google', 'enterprise',
]);

/** Exceptions to the category rule, by slug: true = live, false = not live. */
export const LIVE_OVERRIDES: Record<string, { live: boolean; why: string }> = {
  // In service categories, but computing locally.
  quant: { live: false, why: 'QuantLib pricing math, no data feed' },
  'trading-calendar': { live: false, why: 'exchange calendars computed locally' },
  iso20022: { live: false, why: 'parses payment messages you supply' },
  opengraph: { live: false, why: 'mainly parses HTML you already hold; fetching is optional' },
  'focus-cost': { live: false, why: 'normalises billing export files' },
  rdf: { live: false, why: 'a local Oxigraph store' },
  hydrology: { live: false, why: 'watershed analysis over local rasters' },
  'earth-observation': { live: false, why: 'local STAC files or sample scenes; APIs optional' },
  'us-hardiness': { live: false, why: 'zones are bundled and work offline' },
  'us-wages': { live: false, why: 'annual BLS survey files cached locally' },
  tsa: { live: false, why: 'weekly FOIA reports published days to weeks late' },
  // In local categories, but looking things up remotely.
  cve: { live: true, why: 'queries NVD, CISA KEV, EPSS and OSV' },
  threatintel: { live: true, why: 'enriches against reputation feeds' },
  fhir: { live: true, why: 'queries FHIR REST servers' },
};

export interface OutcomeInput {
  slug: string;
  name: string;
  /** Category ids, primary first. */
  categoryIds: string[];
  secretTypes: string[];
  cloudflare: boolean | string | null;
}

/** Whether the connector fetches from an outside service when queried. */
export function isLiveConnector(c: Omit<OutcomeInput, 'name'>): boolean {
  const o = LIVE_OVERRIDES[c.slug];
  if (o) return o.live;
  if (c.secretTypes.length > 0) return true;
  if (c.cloudflare) return true;
  return SERVICE_CATEGORIES.has(c.categoryIds[0] ?? '');
}

/** The benefit line under the connector name on its card. */
export function outcomeHeadline(c: OutcomeInput): string {
  return isLiveConnector(c) ? `Query ${c.name} from DuckDB — live` : `Use ${c.name} in DuckDB SQL`;
}
