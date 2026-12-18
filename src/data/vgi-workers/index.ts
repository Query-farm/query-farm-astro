import { queryFarmSetupSql } from '../query-farm-repository';
// Orchard worker directory data: the harvested catalog file, validated, with
// facets, install recipes and search documents derived at build time.
//
// The generated file is optional on disk (import.meta.glob), so a checkout
// without a harvest still builds and lists nothing rather than failing.

import { catalogFileSchema, type WorkerRecord, type WorkerFunction, type WorkerTable, type WorkerSchema } from './schema';
import { categories, categoriesFor, families, familyFor, groups, searchAliases, tintClasses } from './taxonomy.mjs';
import { workerIcons } from './icons.mjs';
import { exampleSql, isProbeExample, chooseLeadExample, type ShowcaseQuery } from './example-sql';
import showcaseFile from './showcase.json';
import aviation from '../pdf-aviation.generated.json';
import { pdfSetupSql } from '../pdf-extractor';
import descriptionOverrides from './descriptions.json';
import { anchorFor } from '../../lib/orchard/catalog-links';
import { ORCHARD_RUNTIME, isOrchardProtocol } from '../../lib/orchard/runtime';
// The repo list the harvest works from; read here only to check every worker it includes has a category.
import inventoryToml from '../../../scripts/vgi-workers/inventory.toml?raw';
import { assembleWorkers } from './catalog-files';

// The harvest is one JSON file per worker (catalog/<repo>.json, or a catalog/<repo>/
// directory split by schema for the largest, plus _meta.json for generated_at): see
// scripts/vgi-workers/catalog_store.py and catalog-files.ts. Falls back to a two-worker
// fixture so the pages render before a harvest exists.
const workerFiles = import.meta.glob<Record<string, unknown>>(['./catalog/*.json', './catalog/*/*.json'], { eager: true, import: 'default' });
const fixture = import.meta.glob('./catalog.fixture.json', { eager: true, import: 'default' });
const harvested = assembleWorkers(workerFiles, './catalog/');
const raw = harvested.length
  ? { generated_at: (workerFiles['./catalog/_meta.json'] as { generated_at?: string } | undefined)?.generated_at ?? '', workers: harvested }
  : fixture['./catalog.fixture.json'] ?? { generated_at: '', workers: [] };
const parsed = catalogFileSchema.parse(raw);
const staleVerification = parsed.workers.filter(w => w.verification?.verified && (
  !isOrchardProtocol(w.verification.environment?.protocol_version)
  || w.verification.environment?.engine_version !== `v${ORCHARD_RUNTIME.engineVersion}`
));
if (staleVerification.length) {
  throw new Error(`Orchard requires engine 2.0.1 and VGI protocol 3.4 verification. Refresh: ${staleVerification.map(w => w.repo).join(', ')}`);
}

// Captured sample results (scripts/vgi-workers/capture-results.py), keyed by repo then
// normalised SQL. Optional: a page without one just shows the query.
const resultFiles = import.meta.glob('./results.generated.json', { eager: true, import: 'default' });
type RawResult = { columns: string[]; types: string[]; rows: unknown[][]; more: boolean; captured_at?: string; protocol_version?: string; engine_version?: string; release_tag?: string };
const rawResults = (resultFiles['./results.generated.json'] ?? { workers: {} }) as {
  workers: Record<string, { captured_at: string; results: Record<string, RawResult> }>;
};

/**
 * Connectors that declare a secret but whose main data works without one; a key
 * only raises rate limits or unlocks private or extra data. The harvested
 * catalog can't say this (every secret parameter is marked not required and
 * `required_by` is often empty even when a key is mandatory), so it is curated
 * here from each connector's own secret description. Keys are slugs.
 */
export const OPTIONAL_CREDENTIALS: Record<string, string> = {
  github: 'Public repository REST reads work anonymously (60 requests an hour); a token raises the limit and reaches private repositories. GraphQL operations, including Discussions, require a token even for public data.',
  kalshi: 'Market data is public; credentials are only for your own account (positions, balance).',
  bls: 'Works without a key; a free registration key raises limits and adds catalog features.',
  news: 'The default GDELT provider needs no key; a NewsAPI key adds that provider.',
  arcgis: 'Public ArcGIS services need no credentials; add them only for token-secured services.',
  ckan: 'Public portals need no credentials; a token is only for private datasets.',
  opendatasoft: 'Public portals need no credentials; a key is only for private datasets.',
  socrata: 'Works without a token; an app token raises the portal\'s rate limits.',
  llm: 'Local embeddings and Ollama need no key; add provider keys for hosted models.',
  un: 'Most tables need no key; only the UN Population Division API needs a token.',
  'us-elections': 'Election results need no key; the FEC campaign-finance tables need a free api.data.gov key.',
};

export type SampleResult = RawResult & { capturedAt: string };

// These credentials are optional in the worker API (functions can use SQL
// secrets), but its table-based quick start needs them during discovery.
export const DISCOVERY_CREDENTIALS: Record<string, { option: string; placeholder: string; guidance: string }> = {
  attio: {
    option: 'token',
    placeholder: '<Attio API token>',
    guidance: 'Supply TOKEN on ATTACH, as shown in the installation recipe, or set ATTIO_API_TOKEN in the worker environment before attaching. This discovers workspace object and list tables. A DuckDB secret created afterward is optional for parameterized functions and cannot supply table discovery. Use object/list configuration read scopes and record/list-entry read permissions; mutations require the corresponding read-write permissions. Each row commits separately, without transaction rollback.',
  },
};

/** Connectors whose quick start supplies an optional secret ATTACH option. */
export const ATTACH_CREDENTIALS: Record<string, { option: string; placeholder: string; guidance: string }> = {
  specstream: {
    option: 'api_key',
    placeholder: 'your-specstream-api-key',
    guidance: 'Supply your SpecStream API key in ATTACH API_KEY. To use a DuckDB secret instead, omit API_KEY and create a TYPE specstream secret after attaching. SECRET_NAME selects a named secret and is mutually exclusive with API_KEY. Each query can spend SpecStream credit.',
  },
};

// COPY ... FROM / COPY ... TO formats each worker registers (scripts/vgi-workers/copy-formats.py,
// read from vgi_copy_formats()), keyed by repo. The fleet dump doesn't record them.
const copyFiles = import.meta.glob('./copy-formats.generated.json', { eager: true, import: 'default' });
type RawCopyFormat = {
  name: string;
  direction: 'from' | 'to' | 'both';
  ordered: boolean;
  description: string;
  comment: string;
  tags: Record<string, string>;
  handler: string;
  options: { name: string; type: string; description: string }[];
};
const rawCopy = (copyFiles['./copy-formats.generated.json'] ?? { workers: {} }) as {
  workers: Record<string, { catalog?: string; formats?: RawCopyFormat[]; error?: string }>;
};
export interface CopyFormat {
  /** As advertised by the worker, e.g. `pmtiles`. */
  name: string;
  /** What to type in FORMAT: scoped by the ATTACH alias the page uses (the catalog name). */
  format: string;
  reads: boolean;
  writes: boolean;
  title: string;
  summary: string;
  docMd: string;
  options: { name: string; type: string; description: string }[];
  examples: { description: string; sql: string }[];
  anchor: string;
}

function copyFormatsFor(repo: string, catalog: string): CopyFormat[] {
  return (rawCopy.workers[repo]?.formats ?? []).map(f => {
    let examples: { description: string; sql: string }[] = [];
    try {
      const ex = JSON.parse(f.tags['vgi.example_queries'] ?? '[]');
      if (Array.isArray(ex)) examples = ex.filter(e => e && typeof e.sql === 'string' && !introspectionOnly(e.sql)).map(e => ({ description: String(e.description ?? ''), sql: e.sql }));
    } catch { /* malformed tag: show the generated skeleton instead */ }
    return {
      name: f.name,
      format: `${catalog}.${f.name}`,
      reads: f.direction === 'from' || f.direction === 'both',
      writes: f.direction === 'to' || f.direction === 'both',
      title: f.tags['vgi.title'] ?? '',
      summary: f.comment || f.description,
      docMd: f.tags['vgi.doc_md'] ?? '',
      options: f.options,
      examples,
      anchor: `copy-${f.name}`,
    };
  });
}
// Hand-picked "what you get" queries (showcase.json), keyed by slug.
// The PDF walkthrough opens two actual files. Orchard's standard capture
// attaches a single bundled fixture, so use the separately verified SQL here.
const SHOWCASE: Record<string, ShowcaseQuery | string> = {
  ...showcaseFile,
  'pdf-extractor': {
    title: 'Inspect the structure of the DOT and NASA reports',
    sql: aviation.queries.structure,
    note: 'Unzip https://query.farm/media/posts/duckdb-pdf-records/aviation.zip and start DuckDB in the extracted folder.',
  },
};

export const generatedAt = parsed.generated_at;

export type Category = (typeof categories)[number];
export type Platform = 'osx_arm64' | 'linux_amd64' | 'linux_arm64' | 'windows_amd64' | 'wasm';

export interface InstallStep {
  title: string;
  description?: string;
  code: string;
  lang: string;
}
export interface InstallMethod {
  id: string;
  label: string;
  icon: string;
  steps: InstallStep[];
}

export interface CatalogObject {
  worker: string;
  schema: string;
  name: string;
  kind: 'table' | 'view' | WorkerFunction['kind'];
  comment: string;
  anchor: string;
  /** Short signature: `name(a VARCHAR, b INT) → DOUBLE` or column list. */
  signature: string;
  /** Searchable column / argument names and descriptions. */
  fields: string;
}

export interface CredentialParam {
  name: string;
  type: string | null;
  required: boolean;
  redact: boolean;
  description: string | null;
}

/** One secret type the worker declares, ready to render as a credentials block. */
export interface Credential {
  type: string;
  description: string | null;
  docUrl: string | null;
  params: CredentialParam[];
  /** Functions declaring a requirement on this type, linked into the catalog explorer. */
  neededBy: { name: string; anchor: string | null }[];
  /** A ready-to-fill CREATE SECRET; redacted keys read from the environment. */
  createSql: string;
}

export interface Worker extends WorkerRecord {
  name: string;
  displayTitle: string;
  /** Card/hero icon: icons.mjs, else the primary category's icon. */
  icon: string;
  blurb: string;
  /** Upstream libraries named in the GitHub description, e.g. librosa. */
  builtOn: string[];
  categoryIds: string[];
  primaryCategory: Category | undefined;
  tint: { tile: string; ink: string };
  platforms: Platform[];
  installMethods: InstallMethod[];
  attachSql: string;
  objects: CatalogObject[];
  totals: { tables: number; functions: number; tableFunctions: number; macros: number };
  facets: {
    surfaces: string[];
    needsCredentials: boolean;
    /** Declares credentials, but its main data works without them (OPTIONAL_CREDENTIALS). */
    credentialsOptional: boolean;
    secretTypes: string[];
    indexed: boolean;
    /** HTTPS URL of the Query.Farm-hosted Cloudflare Workers deployment; null when there is none. */
    cloudflare: string | null;
    /** A serverless demo worker (inventory.toml `demo = true`). */
    demo: boolean;
  };
  /** Full secret-type declarations; empty when the worker needs none or none were harvested. */
  credentials: Credential[];
  /** Custom COPY formats (readers and writers) the worker registers on ATTACH. */
  copyFormats: CopyFormat[];
}

const PLATFORM_LABEL: Record<Platform, string> = {
  osx_arm64: 'macOS (Apple silicon)',
  linux_amd64: 'Linux x86-64',
  linux_arm64: 'Linux ARM64',
  windows_amd64: 'Windows x86-64',
  wasm: 'WebAssembly',
};
export const platformLabel = (p: string) => PLATFORM_LABEL[p as Platform] ?? p;

/** The site's standard platform marks (same as the Haybarn install picker and extension pages). */
const PLATFORM_ICON: Record<Platform, string> = {
  osx_arm64: 'simple-icons:apple',
  linux_amd64: 'simple-icons:linux',
  linux_arm64: 'simple-icons:linux',
  windows_amd64: 'simple-icons:windows',
  wasm: 'simple-icons:webassembly',
};
export const platformIcon = (p: string) => PLATFORM_ICON[p as Platform] ?? 'ph:cpu';
const PLATFORM_ORDER: string[] = ['linux_amd64', 'linux_arm64', 'osx_arm64', 'windows_amd64'];
export const platformOrder = (a: string, b: string) =>
  (PLATFORM_ORDER.indexOf(a) + 1 || 99) - (PLATFORM_ORDER.indexOf(b) + 1 || 99);

export const LANGUAGE_ICON: Record<string, string> = {
  'C++': 'simple-icons:cplusplus',
  Rust: 'simple-icons:rust',
  Python: 'simple-icons:python',
  Go: 'simple-icons:go',
  TypeScript: 'simple-icons:typescript',
  TS: 'simple-icons:typescript',
  Java: 'simple-icons:openjdk',
};

// Readable worker names: "Trading calendar", not "vgi-trading-calendar" (the repo keeps that).
// Sentence case; acronyms and product names as their owners write them.
const NAME_OVERRIDES: Record<string, string> = {
  rdap: 'RDAP', dmarc: 'DMARC', sitemap: 'XML Sitemaps',
  'overture-maps': 'Overture Maps', asn1: 'ASN.1', bgp: 'BGP', bson: 'BSON', cbor: 'CBOR', cve: 'CVE', disasm: 'Disassembler',
  'kdb-files': 'kdb+ files',
  'pdf-extractor': 'PDF Extractor',
  evtx: 'Windows event logs (EVTX)', fhir: 'FHIR', fixedformat: 'Fixed-width files', hl7: 'HL7', ical: 'iCalendar',
  ioc: 'Indicators of compromise', iso20022: 'ISO 20022', libpostal: 'libpostal', llm: 'LLM', mft: 'NTFS MFT',
  netflow: 'NetFlow', nlp: 'NLP', odata: 'OData', ortools: 'OR-Tools', pdf: 'PDF', pe: 'PE executables',
  pii: 'PII detection', poi: 'Excel (Apache POI)', pprof: 'pprof', proj: 'PROJ', reghive: 'Registry hives',
  saml: 'SAML', secretscan: 'Secret scanning', sourcemap: 'Source maps', statsmodels: 'statsmodels',
  sympy: 'SymPy', threatintel: 'Threat intel', tiktoken: 'tiktoken', tlsfp: 'TLS fingerprints',
  useragent: 'User agents', x12: 'X12 EDI', x509: 'X.509', xslt: 'XSLT', yara: 'YARA', yfinance: 'Yahoo Finance',
  'azure-loganalytics': 'Azure Log Analytics', 'azure-resourcegraph': 'Azure Resource Graph',
  'etf-first-trust': 'First Trust ETFs', 'etf-globalx': 'Global X ETFs', 'etf-invesco': 'Invesco ETFs',
  'etf-ishares': 'iShares ETFs', 'etf-jpmorgan': 'J.P. Morgan ETFs', 'etf-schwab': 'Schwab ETFs',
  'etf-spdr': 'SPDR ETFs', 'etf-vanguard': 'Vanguard ETFs', 'etf-wisdomtree': 'WisdomTree ETFs',
  github: 'GitHub', mlb: 'MLB',
  // Azure: Microsoft's product names are title case ("Log Analytics"), so the family is too.
  'azure-cost': 'Azure Cost', 'azure-defender': 'Azure Defender', 'azure-directory': 'Azure Directory',
  'azure-files': 'Azure Files', 'azure-governance': 'Azure Governance', 'azure-risk': 'Azure Risk',
  'azure-signins': 'Azure Sign-ins',
  arcgis: 'ArcGIS', hackernews: 'Hacker News', 'open-meteo': 'Open-Meteo', typesafe: 'TypeSafe',
  'scikit-bio': 'scikit-bio', 'scikit-learn': 'scikit-learn',
  nba: 'NBA', nfl: 'NFL', nhl: 'NHL', ufc: 'UFC', nascar: 'NASCAR', f1: 'Formula 1',
  'ncaa-basketball': 'NCAA basketball', 'ncaa-football': 'NCAA football', 'us-soccer': 'US soccer',
  // Economic data: agencies go by their acronyms; BoE/BoJ are clearer spelled out.
  bea: 'BEA', bls: 'BLS', ecb: 'ECB', eia: 'EIA', fred: 'FRED', boe: 'Bank of England', boj: 'Bank of Japan',
  nws: 'NWS', ccxt: 'CCXT', rdf: 'RDF', snmp: 'SNMP', pysal: 'PySAL', lightgbm: 'LightGBM', xgboost: 'XGBoost',
  google: 'Google APIs', 'google-analytics': 'Google Analytics', 'google-search-console': 'Google Search Console',
  opengraph: 'Open Graph', tika: 'Apache Tika',
  // SaaS & data-stack products: their own brand casing.
  ckan: 'CKAN', cloudquery: 'CloudQuery', dbt: 'dbt', dlt: 'dlt', datahub: 'DataHub', gitlab: 'GitLab',
  launchdarkly: 'LaunchDarkly', pagerduty: 'PagerDuty', posthog: 'PostHog', openlineage: 'OpenLineage',
  openmetadata: 'OpenMetadata', opendatasoft: 'Opendatasoft', rabbitmq: 'RabbitMQ', nats: 'NATS',
  pubsub: 'Google Pub/Sub', 'focus-cost': 'FOCUS cloud costs', 'unity-catalog': 'Unity Catalog',
  airflow: 'Apache Airflow', cars: 'Cars & vehicle safety', elements: 'Periodic table', un: 'United Nations',
  tsa: 'TSA checkpoint volumes', 'us-congress': 'US Congress', 'us-elections': 'US elections',
  'us-state-legislatures': 'US state legislatures', 'us-wages': 'US wages (OEWS)', 'us-hardiness': 'USDA hardiness zones', kubernetes: 'Kubernetes', terraform: 'Terraform',
  // Workers in inventory.toml not yet listed (private or unreleased), named ahead of time.
  mvt: 'Vector tiles (MVT)', cdc: 'Postgres CDC', graphql: 'GraphQL', grpc: 'gRPC',
  ldap: 'LDAP', scim: 'SCIM', soap: 'SOAP', opa: 'OPA', fsm: 'State machines', kinesis: 'Kinesis',
};
export function workerName(slug: string): string {
  if (NAME_OVERRIDES[slug]) return NAME_OVERRIDES[slug];
  const words = slug.split('-');
  if (words[0] === 'azure') return ['Azure', ...words.slice(1)].join(' ');
  const text = words.join(' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Suggested environment-variable name for a redacted credential placeholder. */
function envVarFor(type: string, param: string): string {
  const p = param.toLowerCase();
  // `anthropic_api_key` already names its service; `api_key` / `key` borrow the type's.
  if (/_(api_key|token|key)$/.test(p) && p !== 'api_key') return p.toUpperCase();
  return `${type}_${p}`.toUpperCase().replace(/[^A-Z0-9_]+/g, '_');
}

function createSecretSql(type: string, params: CredentialParam[]): string {
  if (!params.length) return `CREATE SECRET ${type} (TYPE ${type});`;
  const width = Math.max(...params.map(p => p.name.length));
  const lines = params.map((p, i) => {
    const value = `'<${p.redact ? envVarFor(type, p.name) : p.name}>'`;
    const sep = i < params.length - 1 ? ',' : '';
    const notes = [p.required ? 'required' : '', p.redact ? 'secret' : ''].filter(Boolean).join(', ');
    return `    ${p.name.padEnd(width)} ${value}${sep}${notes ? `  -- ${notes}` : ''}`;
  });
  return `CREATE SECRET ${type} (\n    TYPE ${type},\n${lines.join('\n')}\n);`;
}

function credentialsFor(w: WorkerRecord): Credential[] {
  const fnAnchors = new Map<string, string>();
  for (const s of w.schemas) {
    for (const name of groupOverloads(s.functions).keys()) fnAnchors.set(`${s.name}.${name}`.toLowerCase(), anchorFor(s.name, name));
  }
  return (w.secret_type_details ?? []).map(st => {
    const params: CredentialParam[] = st.parameters.map(p => ({
      name: p.name,
      type: p.type ?? null,
      required: Boolean(p.required),
      redact: Boolean(p.redact),
      description: p.description ?? null,
    }));
    return {
      type: st.name,
      description: st.description ?? null,
      docUrl: st.doc_url ?? null,
      params,
      neededBy: st.required_by.map(q => ({ name: q.split('.').pop() ?? q, anchor: fnAnchors.get(q.toLowerCase()) ?? null })),
      createSql: createSecretSql(st.name, params),
    };
  });
}

const fnSignature = (f: WorkerFunction) => {
  const args = f.arguments
    .map(a => [a.name, a.type].filter(Boolean).join(' '))
    .join(', ');
  return `${f.name}(${args})${f.return_type ? ` → ${f.return_type}` : ''}`;
};
const tableSignature = (t: WorkerTable) =>
  `${t.name}(${t.columns.slice(0, 6).map(c => c.name).join(', ')}${t.columns.length > 6 ? ', …' : ''})`;

/** Group a schema's functions by name, preserving first-seen order. */
export function groupOverloads(fns: WorkerFunction[]): Map<string, WorkerFunction[]> {
  const m = new Map<string, WorkerFunction[]>();
  for (const f of fns) (m.get(f.name) ?? m.set(f.name, []).get(f.name)!).push(f);
  return m;
}

// ── Examples ────────────────────────────────────────────────────────────────
export interface ObjectExample {
  description: string | null;
  sql: string;
}
export const normSql = (q: string) => q.trim().replace(/;\s*$/, '').replace(/\s+/g, ' ').toLowerCase();
const tagExamples = (v: unknown): ObjectExample[] =>
  Array.isArray(v)
    ? v.flatMap(e =>
        e && typeof e === 'object' && typeof (e as { sql?: unknown }).sql === 'string'
          ? [{ description: ((e as { description?: string }).description ?? null) || null, sql: (e as { sql: string }).sql }]
          : [],
      )
    : [];
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** `sql` calls function `name` (bare or qualified): `name(`. */
const callsFn = (sql: string, name: string) => new RegExp(`(^|[^\\w])"?${esc(name)}"?\\s*\\(`, 'i').test(sql);
/** `sql` reads table `name`: `FROM|JOIN [cat.][schema.]name`. */
const readsTable = (sql: string, name: string) =>
  new RegExp(`\\b(from|join)\\s+(("?\\w+"?)\\.){0,2}"?${esc(name)}"?(?![\\w(])`, 'i').test(sql);
const mentions = (sql: string, name: string) => callsFn(sql, name) || readsTable(sql, name);

/**
 * An example that only reads DuckDB's own catalog ("SELECT function_name FROM
 * duckdb_functions() WHERE database_name = 'fred'") shows nothing the worker does, so
 * the directory leaves it out. Worker examples call the worker fully qualified
 * (`fred.main.observations(...)`), so one with no three-part reference that reads a
 * system function or table is introspection only.
 */
const SYSTEM_CATALOG = /\b(duckdb_\w+|vgi_copy_formats|vgi_catalogs|vgi_secret_types|information_schema|pragma_\w+)\b/i;
const QUALIFIED_REF = /\b[a-z_]\w*\.[a-z_]\w*\.[a-z_]\w*/i;
export const introspectionOnly = (sql: string) => SYSTEM_CATALOG.test(sql) && !QUALIFIED_REF.test(sql);

/**
 * The examples an object (table, function overload group or schema) declares, deduped.
 * `vgi.example_queries` is the author's list for this object. `vgi.executable_examples` is
 * often inherited from the catalog, so for a table or function it only counts when the SQL
 * actually uses the object.
 */
export function objectExamples(
  objs: { name?: string; tags?: Record<string, unknown> | null; examples?: string[] }[],
  opts: { requireMention?: boolean } = {},
): ObjectExample[] {
  const seen = new Set<string>();
  const out: ObjectExample[] = [];
  const add = (e: ObjectExample) => {
    const k = normSql(e.sql);
    if (!k || seen.has(k) || introspectionOnly(e.sql)) return;
    seen.add(k);
    out.push({ ...e, sql: e.sql.trim().replace(/;?\s*$/, ';') });
  };
  for (const o of objs) {
    const tags = o.tags ?? {};
    for (const e of tagExamples(tags['vgi.example_queries'])) add(e);
    for (const sql of o.examples ?? []) add({ description: null, sql });
    for (const e of tagExamples(tags['vgi.executable_examples'])) {
      if (opts.requireMention === false || (o.name && mentions(e.sql, o.name))) add(e);
    }
  }
  return out;
}

/**
 * The agent test tasks a person would actually ask: `vgi.agent_test_tasks` are written to
 * test an AI agent, so many carry fixture data (hex/BLOB literals, JSON, XML, test-file
 * paths) or output rules. Keep short, literal-free ones, drop the "Using the attached
 * 'x' worker," preamble, and cap the list.
 */
const FIXTURE = [
  /\n/,
  /from_hex|\bBLOB\b|\\x[0-9a-f]{2}/i,
  /'[0-9a-f]{16,}'/i, // hex literal
  /[A-Za-z0-9+/]{32,}={0,2}/, // base64 run
  /[{[]\s*"/, // JSON
  /<[a-z][\w:-]*[\s>/]/i, // XML/HTML markup
  /\btest\/|\/data\/|\.(?:exe|dll|so|bin|pcap|evtx|dat)\b/i, // fixture files
  /'[^']{48,}'/, // long quoted payload
  /\bcolumn(?:s)? named\b|\breturn (?:one|a single|the count as) (?:column|value)/i, // grading instructions
];
export function readableQuestions(tasks: string[], max = 6): string[] {
  const out: string[] = [];
  for (const raw of tasks) {
    let q = raw.trim().replace(/^Using (?:only )?the attached (?:'[^']+'|\S+) worker,\s*/i, '');
    q = q.charAt(0).toUpperCase() + q.slice(1);
    if (q.length > 160 || FIXTURE.some(re => re.test(q))) continue;
    if (!out.includes(q)) out.push(q);
    if (out.length >= max) break;
  }
  return out;
}

/** Normalised SQL of every example the Catalog explorer shows (schema blocks, tables, function groups). */
export function catalogViewSql(w: { schemas: WorkerSchema[] }): Set<string> {
  const out = new Set<string>();
  const add = (xs: ObjectExample[]) => xs.forEach(e => out.add(normSql(e.sql)));
  for (const s of w.schemas) {
    add(objectExamples([s], { requireMention: false }));
    for (const t of s.tables) add(objectExamples([t]));
    for (const group of groupOverloads(s.functions).values()) add(objectExamples(group));
  }
  return out;
}

/** Catalog objects an example query uses, as {name, anchor} for linking into the explorer. */
export function exampleObjects(w: { schemas: WorkerSchema[] }, sql: string): { name: string; anchor: string }[] {
  const out: { name: string; anchor: string }[] = [];
  for (const s of w.schemas) {
    for (const t of s.tables) if (readsTable(sql, t.name)) out.push({ name: t.name, anchor: anchorFor(s.name, t.name) });
    for (const name of groupOverloads(s.functions).keys()) if (callsFn(sql, name)) out.push({ name, anchor: anchorFor(s.name, name) });
  }
  // In order of first use in the query.
  const at = (n: string) => sql.toLowerCase().search(new RegExp(`[^\\w]"?${esc(n.toLowerCase())}"?([^\\w]|$)`));
  return out.sort((a, b) => at(a.name) - at(b.name)).slice(0, 5);
}

function quote(s: string) {
  return `'${s.replace(/'/g, "''")}'`;
}

const imageTag = (w: WorkerRecord) => (w.release?.tag ? w.release.tag.replace(/^v/, '') : 'latest');

/**
 * `github-auto://` picks the release asset for the host platform by name. With no `@tag` the
 * extension resolves the repo's latest release at ATTACH time (vgi e9115c4) and pins that tag
 * for the session, so the published snippet never goes stale. The harvest-verified tag stays
 * as the pin hint.
 */
const githubAuto = (w: WorkerRecord) => {
  const loc = w.run?.github_auto ?? `github-auto://Query-farm/${w.repo}`;
  return loc.replace(/@v?\d+\.\d+\.\d+[^/'\s]*/, '');
};
/** Python workers aren't on PyPI; uvx installs them straight from the release tag. */
const uvxLocation = (w: WorkerRecord) =>
  w.run?.uvx ?? `uvx --from git+${w.repo_url}@${w.release?.tag ?? 'main'} ${w.run?.script ?? `${w.repo}-worker`}`;

/** Orchard uses DuckDB 2.0.1+ host discovery; Haybarn ships VGI in community. */
export const VGI_SETUP = {
  duckdb: queryFarmSetupSql('vgi'),
  haybarn: ['INSTALL vgi FROM community;', 'LOAD vgi;'].join('\n'),
} as const;

/** The ATTACH (plus first example query). The extension setup is shown separately, per engine. */
export function attachSql(w: WorkerRecord, location: string, comment?: string) {
  const discovery = DISCOVERY_CREDENTIALS[w.slug] ?? ATTACH_CREDENTIALS[w.slug];
  const required = w.attach_options.filter(o => o.required || o.name.toLowerCase() === discovery?.option);
  const opts = [`TYPE vgi`, `LOCATION ${quote(location)}`, ...required.map(o =>
    `${o.name.toUpperCase()} ${quote(o.name.toLowerCase() === discovery?.option ? discovery.placeholder : '…')}`)];
  if (w.example_database) opts.push(`DATABASE ${quote(w.example_database)}`);
  return [
    ...(comment ? [`-- ${comment}`] : []),
    ...(w.example_database ? [`-- Replace ${w.example_database} with your local database root.`] : []),
    `ATTACH ${quote(w.catalog)} AS ${w.catalog} (`,
    opts.map(o => `  ${o}`).join(',\n'),
    ');',
    ...(w.example_database ? [`SHOW TABLES FROM ${w.catalog};`] : []),
  ].join('\n');
}

// Install recipes, best first. The vgi extension's transports do the fetching:
// `github-auto://` downloads, SHA-256-checks and caches the platform binary,
// `oci://` runs the signed image, and a uvx command builds a Python worker
// from its tag. Java workers ship only a jar (no per-platform archive), which
// `github-auto://` can't launch, so their pages lead with the image instead.
// ── Listing facets from inventory.toml ──────────────────────────────────────
// The harvest stamps `cloudflare` / `demo` (and a custom `slug`) on each record; the
// inventory is read here too so an edit there shows up before the next harvest/facets run.
type InventoryEntry = { repo: string; slug: string; catalog: string; cloudflare: string | null; demo: boolean };
const inventoryEntries: InventoryEntry[] = [
  ...(inventoryToml.split(/^\[exclude\]/m)[0].split(/^\[include\]/m)[1] ?? '').matchAll(/^(vgi-[\w.-]+)\s*=\s*(.*)$/gm),
].map(([, repo, opts]) => ({
  repo,
  slug: opts.match(/\bslug\s*=\s*"([^"]+)"/)?.[1] ?? repo.replace(/^vgi-/, ''),
  catalog: opts.match(/\bcatalog\s*=\s*"([^"]+)"/)?.[1] ?? repo.replace(/^vgi-/, '').replace(/-/g, '_'),
  cloudflare: opts.match(/\bcloudflare\s*=\s*"(https:\/\/[^"]+)"/)?.[1] ?? null,
  demo: /\bdemo\s*=\s*true\b/.test(opts),
}));
const inventoryByRepo = new Map(inventoryEntries.map(e => [e.repo, e]));

/** Cloudflare URL + demo flag for a record: inventory.toml first, then the harvested fields. */
export function hostingFor(w: Pick<WorkerRecord, 'repo' | 'cloudflare' | 'demo'>): { cloudflare: string | null; demo: boolean } {
  const inv = inventoryByRepo.get(w.repo);
  return { cloudflare: inv ? inv.cloudflare : (w.cloudflare ?? null), demo: inv ? inv.demo : Boolean(w.demo) };
}

/** Every inventory worker Query.Farm runs on Cloudflare, listed in the directory or not yet
 *  (a worker appears here as soon as inventory.toml names its URL; its page once harvested). */
export const cloudflareInventory = inventoryEntries.filter((e): e is InventoryEntry & { cloudflare: string } => Boolean(e.cloudflare));

function installMethods(w: WorkerRecord, pinned = false): InstallMethod[] {
  if (w.slug === 'pdf-extractor') {
    const setup = pdfSetupSql(pinned ? w.release?.tag : undefined);
    return [{
      id: 'github', label: 'From GitHub', icon: 'simple-icons:github',
      steps: [{
        title: 'Attach the two aviation PDFs locally',
        description: 'Unzip https://query.farm/media/posts/duckdb-pdf-records/aviation.zip in your DuckDB working directory. VGI downloads and caches the worker automatically.',
        lang: 'sql',
        code: setup.slice(setup.indexOf('ATTACH')),
      }],
    }];
  }
  const out: InstallMethod[] = [];
  const assets = w.release?.assets ?? [];
  const tarballs = assets.filter(a => /_(amd64|arm64)$/.test(a.platform) && a.name.endsWith('.tar.gz'));
  const runsOnDockerOnly = w.run?.method === 'docker';

  // A worker verified against an HTTP(S) endpoint (e.g. a hosted Cloudflare Worker):
  // nothing to install, so it leads.
  // Query.Farm's Cloudflare deployment (inventory.toml) wins over a verified HTTP LOCATION.
  const cloudflare = hostingFor(w).cloudflare;
  const hosted = cloudflare ?? w.verification?.location;
  if (hosted && /^https?:\/\//.test(hosted))
    out.push({
      id: 'hosted',
      label: cloudflare ? 'Hosted demo' : 'Hosted',
      icon: cloudflare ? 'ph:lightning' : 'ph:cloud',
      steps: [
        {
          title: cloudflare ? 'Attach the hosted demo on Cloudflare' : 'Attach the hosted endpoint',
          description: cloudflare
            ? 'Nothing to install: Query.Farm runs a public demo of this worker on Cloudflare Workers and the vgi extension talks to it over HTTPS.'
            : 'Nothing to install: the vgi extension talks to the worker over HTTPS.',
          lang: 'sql',
          code: attachSql(w, hosted),
        },
      ],
    });

  if (tarballs.length && !runsOnDockerOnly)
    out.push({
      id: 'github',
      label: 'From GitHub',
      icon: 'simple-icons:github',
      steps: [
        {
          title: 'Attach the release directly',
          description: pinned
            ? 'Uses the verified release each time you attach the connector.'
            : 'Downloads the latest release for your platform and caches it locally.',
          lang: 'sql',
          code: attachSql(w, `${githubAuto(w)}${pinned && w.release ? `@${w.release.tag}` : ''}`),
        },
      ],
    });

  // A single-file worker script with no console entry point (vgi-lightgbm, vgi-xgboost):
  // the harvest verified a `uv run --with <package> <script URL>` LOCATION, so show that.
  const uvRun = w.verification?.location;
  if (w.language === 'Python' && !runsOnDockerOnly && uvRun?.startsWith('uv run '))
    out.push({
      id: 'uvx',
      label: 'uv',
      icon: 'simple-icons:python',
      steps: [
        {
          title: 'Attach with uv',
          description: 'Needs uv. uv fetches the worker script and its package at the release tag on first attach and reuses the cached environment after that.',
          lang: 'sql',
          code: attachSql(w, uvRun),
        },
      ],
    });
  else if (w.language === 'Python' && !runsOnDockerOnly)
    out.push({
      id: 'uvx',
      label: 'uvx',
      icon: 'simple-icons:python',
      steps: [
        {
          title: 'Attach with uvx',
          description: 'Needs uv. uvx builds the worker from its release tag on first attach and reuses the cached environment after that.',
          lang: 'sql',
          code: attachSql(w, uvxLocation(w)),
        },
      ],
    });

  if (w.image)
    out.push({
      id: 'docker',
      label: 'Docker',
      icon: 'simple-icons:docker',
      steps: [
        {
          title: 'Attach the signed image',
          description: 'Needs Docker, Podman or another OCI runtime. The extension runs the container and talks to it over stdio.',
          lang: 'sql',
          code: attachSql(w, `oci://${w.image}:${imageTag(w)}`),
        },
      ],
    });

  return out;
}

/** Published release pins for readers who need repeatable installations. */
export function pinnedInstallMethods(w: WorkerRecord): InstallMethod[] {
  return w.release ? installMethods(w, true).filter(method => method.id !== 'hosted') : [];
}

const LANG_TOKEN = /^(python|rust|go|golang|typescript|ts|java|bun|c\+\+)$/i;

/** GitHub descriptions often end "(Python)" or "(Python, librosa)": the language
 *  repeats the badge, so drop it and keep any library as `builtOn`. */
function splitTagline(t: string): { text: string; builtOn: string[] } {
  let text = t.trim().replace(/\s*A VGI worker\.?$/i, '');
  const m = text.match(/\s*\(([^()]*)\)\s*\.?$/);
  if (!m) return { text, builtOn: [] };
  const parts = m[1].split(',').map(p => p.trim()).filter(Boolean);
  if (!parts.some(p => LANG_TOKEN.test(p))) return { text, builtOn: [] };
  return { text: text.slice(0, m.index).trim(), builtOn: parts.filter(p => !LANG_TOKEN.test(p)) };
}
/** Every worker here is for DuckDB, so a trailing "for/in DuckDB" says nothing. */
// Stripping it (or the language suffix) can leave a dangling separator: "… schedules — for DuckDB".
const trimDuckdb = (t: string) =>
  t.replace(/\s+(for|in|into)\s+DuckDB\.?$/i, '').replace(/[\s—–:;,-]+$/, '');

/** Card descriptions read as one consistent voice: drop "in DuckDB with SQL" and other
 *  VGI/DuckDB boilerplate (every connector here is both), trailing repo names and
 *  periods; descriptions.json overrides the ones rules can't fix. */
const DESCRIPTIONS = descriptionOverrides as unknown as Record<string, string>;
function cleanBlurb(slug: string, text: string): string {
  if (typeof DESCRIPTIONS[slug] === 'string') return DESCRIPTIONS[slug];
  let s = text.trim();
  // ETF family: "<Issuer> US ETF data (catalog + holdings) as DuckDB tables over VGI…"
  const etf = s.match(/^(.*?)\s+US ETF data\s*\(/);
  if (etf) return `${etf[1]} US ETFs — fund lineup and holdings`;
  s = s
    .replace(/\\\$/g, '$')
    .replace(/^(?:a\s+)?(?:read-only\s+)?VGI worker:?\s*(?:exposing\s+)?/i, '')
    .replace(/\s*[—–-]?\s*an?\s+read-only VGI worker(?: by Query\.Farm)?\.?/i, '')
    .replace(/\s*\(VGI worker\)/i, '')
    .replace(/\s+(?:in|for|to)\s+(?:DuckDB(?:\/SQL)?|Haybarn)(?:\s+with)?\s+SQL\b/gi, '')
    .replace(/\s+for DuckDB\/SQL\b/gi, '')
    .replace(/\s+as (?:ordinary |queryable )?DuckDB (?:tables|table functions)(?: over VGI)?/gi, '')
    .replace(/\s*[—–-]\s*vgi-[a-z0-9-]+\.?$/i, '')
    .replace(/\.\s*$/, '')
    .replace(/[\s—–:;,-]+$/, '');
  return s.charAt(0).toUpperCase() === s.charAt(0) || /^(?:i[A-Z]|scikit|e[A-Z])/.test(s) ? s : s.charAt(0).toUpperCase() + s.slice(1);
}

function enrich(w: WorkerRecord): Worker {
  // inventory.toml's slug (page URL) wins, so a rename needs no re-harvest.
  w = { ...w, slug: inventoryByRepo.get(w.repo)?.slug ?? w.slug };
  const tag = splitTagline(w.tagline ?? '');
  const cats = categoriesFor(w.slug);
  const primary = cats[0];
  const objects: CatalogObject[] = [];
  let tables = 0, functions = 0, tableFunctions = 0, macros = 0;
  for (const s of w.schemas) {
    for (const t of s.tables) {
      tables++;
      objects.push({ worker: w.slug, schema: s.name, name: t.name, kind: t.kind, comment: t.comment ?? '', anchor: anchorFor(s.name, t.name), signature: tableSignature(t), fields: t.columns.map(c => `${c.name} ${c.comment ?? ''}`).join(' ') });
    }
    // Overloads share a name: one object (and one anchor) per name.
    for (const [name, group] of groupOverloads(s.functions)) {
      const f = group[0];
      if (f.kind === 'macro' || f.kind === 'table_macro') macros++;
      else if (f.kind === 'table' || f.kind === 'table_in_out') tableFunctions++;
      else functions++;
      objects.push({
        worker: w.slug,
        schema: s.name,
        name,
        kind: f.kind,
        comment: group.find(g => g.comment)?.comment ?? '',
        anchor: anchorFor(s.name, name),
        signature: group.map(fnSignature).join(' | '),
        fields: group.flatMap(g => g.arguments.map(a => `${a.name ?? ''} ${a.description ?? ''}`)).join(' '),
      });
    }
  }
  const surfaces = [
    tables && 'tables',
    tableFunctions && 'table functions',
    functions && 'scalar functions',
    macros && 'macros',
  ].filter(Boolean) as string[];
  const copyFormats = copyFormatsFor(w.repo, w.catalog);
  if (copyFormats.length) surfaces.push('copy formats');
  // Declared, not guessed: a secret type or a required/secret ATTACH option.
  // Some connectors declare a secret but work without it (OPTIONAL_CREDENTIALS).
  const secretTypes = w.secret_types ?? [];
  const declaresCredentials = secretTypes.length > 0 || w.attach_options.some(o => o.required || (o as { secret?: boolean }).secret);
  const credentialsOptional = declaresCredentials && w.slug in OPTIONAL_CREDENTIALS;
  const needsCredentials = declaresCredentials && !credentialsOptional;
  const platforms = Array.from(
    new Set((w.release?.assets ?? []).map(a => a.platform).filter(p => p in PLATFORM_LABEL)),
  ) as Platform[];
  const methods = installMethods(w);
  const preferred = methods[0];

  return {
    ...w,
    example_queries: w.example_queries.filter(e => !e.sql || !introspectionOnly(e.sql)).map(e => ({ ...e, sql: exampleSql(e.sql) })),
    name: workerName(w.slug),
    displayTitle: w.title || w.tagline || w.repo,
    // The worker's own vgi.subtitle first: the GitHub description is a fallback, since
    // other tooling rewrites it (e.g. "vgi-fred — Query Farm VGI worker with …").
    blurb: cleanBlurb(w.slug, w.subtitle?.trim() || trimDuckdb(tag.text) || w.summary || ''),
    builtOn: tag.builtOn,
    categoryIds: cats.map(c => c.id),
    primaryCategory: primary,
    icon: (workerIcons as Record<string, string>)[w.slug] ?? primary?.icon ?? 'ph:cube',
    tint: tintClasses[(primary?.tint ?? 'slate') as keyof typeof tintClasses],
    platforms,
    installMethods: methods,
    attachSql: preferred?.steps.at(-1)?.code ?? attachSql(w, uvxLocation(w)),
    objects,
    totals: { tables, functions, tableFunctions, macros },
    facets: { surfaces, needsCredentials, credentialsOptional, secretTypes: secretTypes.map(t => t.name), indexed: w.harvest?.status === 'ok', ...hostingFor(w) },
    credentials: credentialsFor(w),
    copyFormats,
  };
}

const all = parsed.workers.map(enrich).sort((a, b) => a.slug.localeCompare(b.slug));

/** Listing rule: a worker is listed only once it has been verified — attached the
 *  way its page tells users to, with every executable example passing. Records
 *  from before `vgi-lint dump` fall back to "the harvest attached it". */
const isListed = (w: Worker) => (w.verification ? w.verification.verified : w.harvest?.status === 'ok');
export const workers: Worker[] = all.filter(isListed);
/** Known but not listed (failed verification or not attachable) — for reports, not pages. */
export const unlistedWorkers = all.filter(w => !isListed(w)).map(w => ({ repo: w.repo, reason: w.verification?.status ?? w.harvest?.error ?? w.harvest?.status ?? 'unknown' }));

// Build-time contract: every listed worker is classified.
const unclassified = workers.filter(w => w.categoryIds.length === 0).map(w => w.slug);
if (unclassified.length) {
  throw new Error(`Orchard taxonomy: unclassified workers ${unclassified.join(', ')} — add them to src/data/vgi-workers/taxonomy.mjs`);
}

// …and every worker inventory.toml includes (listed yet or not) already has a category,
// so adding a repo there without classifying it fails the build instead of shipping an
// unclassified card after the next harvest.
/** Every worker inventory.toml includes: built, whether or not it's listed yet. */
const inventorySlugs = inventoryEntries.map(e => e.slug);
/** "Workers built" figure for marketing copy (/vgi), so it tracks the inventory instead of drifting. */
export const builtWorkerCount = inventorySlugs.length;
{
  const missing = inventorySlugs.filter(s => categoriesFor(s).length === 0);
  if (missing.length) {
    throw new Error(`Orchard taxonomy: inventory.toml includes workers with no category: ${missing.join(', ')} — add them to src/data/vgi-workers/taxonomy.mjs`);
  }
}

export { categories, groups, families, familyFor };
export const categoryById = (id: string) => categories.find(c => c.id === id);
export const getWorker = (slug: string) => workers.find(w => w.slug === slug);
/** How well a captured result shows off a worker: a real table beats a one-cell
 *  true/false check (many catalog examples are assertions written for tests). */
export function resultScore(r: SampleResult | undefined): number {
  if (!r || r.rows.length === 0) return 0;
  const single = r.rows.length === 1 && r.columns.length === 1;
  if (single) return typeof r.rows[0][0] === 'boolean' ? 0.5 : 1;
  return 2 + Math.min(r.rows.length, 5) / 5 + Math.min(r.columns.length, 6) / 6;
}

type ExampleLike = { sql?: string | null; title?: string | null; description?: string | null };

/** A captured demonstration, excluding schema probes, assertions and fixtures.
 *  Use leadExampleFor for page content: curated SQL does not require captured output. */
export function showcaseFor(w: { repo: string; slug?: string; example_queries: ExampleLike[] }): { title: string | null; sql: string; result: SampleResult } | undefined {
  const pick = SHOWCASE[w.slug ?? w.repo.replace(/^vgi-/, '')];
  if (pick && typeof pick === 'object') {
    const result = sampleResult(w, pick.sql);
    if (result) return { title: pick.title, sql: pick.sql, result };
  }
  for (const e of w.example_queries) {
    if (!e.sql || introspectionOnly(e.sql) || isProbeExample(e.sql)) continue;
    const result = sampleResult(w, e.sql);
    if (result && result.rows.length >= 1 && result.columns.length >= 2) return { title: e.title || e.description || null, sql: e.sql, result };
  }
  return undefined;
}

/** The hand-picked showcase query for a slug (showcase.json), whether or not its result was captured. */
export function showcaseQuery(slug: string): ShowcaseQuery | undefined {
  const pick = SHOWCASE[slug];
  return pick && typeof pick === 'object' ? pick : undefined;
}

/** The page's lead example, even when its result needs credentials or hasn't been captured. */
export function leadExampleFor(w: { repo: string; slug?: string; example_queries: ExampleLike[] }): (ShowcaseQuery & { result?: SampleResult }) | undefined {
  const chosen = chooseLeadExample(showcaseQuery(w.slug ?? w.repo.replace(/^vgi-/, '')), () => showcaseFor(w));
  if (!chosen) return undefined;
  const result = sampleResult(w, chosen.sql);
  return { ...chosen, title: chosen.title && chosen.title.length <= 100 ? chosen.title : 'See what you can query', result: result?.rows.length ? result : undefined };
}

/** Setup and the demonstration always use the same chosen query. */
export function starterQuery(w: { repo: string; slug?: string; example_queries: ExampleLike[] }): string | undefined {
  return leadExampleFor(w)?.sql;
}

/** The captured result for one of a worker's queries, if there is one. */
export function sampleResult(w: { repo: string }, sql: string): SampleResult | undefined {
  if (w.repo === 'vgi-pdf-extractor' && normSql(sql) === normSql(aviation.queries.structure)) {
    return { ...aviation.results.structure, capturedAt: aviation.capturedAt,
      engine_version: aviation.engine, protocol_version: aviation.protocol, release_tag: `v${aviation.version}` };
  }
  const rw = rawResults.workers[w.repo];
  const r = rw?.results[normSql(sql)];
  return r && isOrchardProtocol(r.protocol_version) && r.engine_version === ORCHARD_RUNTIME.engineVersion
    ? { ...r, capturedAt: r.captured_at ?? rw.captured_at } : undefined;
}
export const workersInCategory = (id: string) => workers.filter(w => w.categoryIds.includes(id));
export const languages = Array.from(new Set(workers.map(w => w.language))).sort();

export function relatedWorkers(w: Worker, n = 3): Worker[] {
  const pool = workers.filter(o => o.slug !== w.slug && o.categoryIds.some(c => w.categoryIds.includes(c)));
  const kw = new Set(w.keywords.map(k => k.toLowerCase()));
  return pool
    .map(o => ({ o, score: o.keywords.filter(k => kw.has(k.toLowerCase())).length + (o.primaryCategory?.id === w.primaryCategory?.id ? 1 : 0) }))
    .sort((a, b) => b.score - a.score || a.o.slug.localeCompare(b.o.slug))
    .slice(0, n)
    .map(x => x.o);
}

/** Documents for client-side full-text search: one per worker, one per object. */
export function searchDocuments() {
  const docs: Record<string, unknown>[] = [];
  const seen = new Set<string>();
  for (const w of workers) {
    docs.push({
      id: `w:${w.slug}`,
      type: 'worker',
      worker: w.slug,
      title: workerName(w.slug),
      text: [w.repo, w.displayTitle, w.blurb, w.summary].filter(Boolean).join(' — '),
      blurb: w.blurb,
      keywords: [...w.keywords, ...w.topics, ...w.categories, ...(searchAliases[w.slug as keyof typeof searchAliases] ?? []), ...(w.facets.cloudflare ? ['Cloudflare', 'serverless', 'hosted', 'WASM', 'browser'] : []), ...(w.facets.demo ? ['demo'] : [])].join(' '),
      category: w.categoryIds.join(' '),
      language: w.language,
    });
    for (const o of w.objects) {
      const id = `o:${w.slug}:${o.schema}.${o.name}`;
      if (seen.has(id)) continue; // a table and a function may share a name
      seen.add(id);
      docs.push({
        id,
        type: o.kind,
        worker: w.slug,
        workerName: w.name,
        title: o.name,
        text: o.comment,
        keywords: o.signature,
        fields: o.fields,
        anchor: o.anchor,
        category: w.categoryIds.join(' '),
        language: w.language,
      });
    }
    for (const st of w.settings) {
      docs.push({
        id: `s:${w.slug}:${st.name}`,
        type: 'setting',
        worker: w.slug,
        workerName: w.name,
        title: st.name,
        text: st.description ?? '',
        keywords: `SET setting ${st.type ?? ''}`,
        anchor: `setting-${st.name}`,
        category: w.categoryIds.join(' '),
        language: w.language,
      });
    }
    for (const f of w.copyFormats) {
      docs.push({
        id: `c:${w.slug}:${f.name}`,
        type: 'copy format',
        worker: w.slug,
        workerName: w.name,
        title: f.format,
        text: [f.title, f.summary].filter(Boolean).join(' — '),
        keywords: [f.reads && 'COPY FROM import read', f.writes && 'COPY TO export write', f.name].filter(Boolean).join(' '),
        fields: f.options.map(o => `${o.name} ${o.description}`).join(' '),
        anchor: f.anchor,
        category: w.categoryIds.join(' '),
        language: w.language,
      });
    }
  }
  return docs;
}

export const tintFor = (t: string) => tintClasses[(t in tintClasses ? t : 'slate') as keyof typeof tintClasses];
