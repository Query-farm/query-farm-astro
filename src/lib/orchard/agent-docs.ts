// Build-time exports. Never import this module into a Pages Function bundle.
import { workers, generatedAt, VGI_SETUP, OPTIONAL_CREDENTIALS, DISCOVERY_CREDENTIALS, ATTACH_CREDENTIALS, pinnedInstallMethods, leadExampleFor, type Worker } from '../../data/vgi-workers';
import { hostedWorker, consoleNewHref, HOSTED_MONTHLY_MINIMUM_USD } from './hostable';
import { ORCHARD_RUNTIME } from './runtime';
import { agentObjects, objectsInExample, type AgentObject } from './agent-objects';
import { absolute, ORCHARD_ROOT, ORCHARD_API, connectorLinks, objectListUrl } from './agent-links';
import { LIMITS } from './search-index';
import { markdownCode as code, objectResourceMarkdown } from './object-markdown';
import { REFERENCE_BUDGET } from './object-reference';

export const OBJECT_PAGE_SIZE = 25;
const caches = new WeakMap<Worker, AgentObject[]>();
export function objectsFor(w: Worker) {
  let objects = caches.get(w);
  if (!objects) { objects = agentObjects(w); caches.set(w, objects); }
  return objects;
}
/** Worker Markdown sits under "## Connector reference": push every heading down two levels (outside code fences), capped at h6. */
function nestHeadings(md: string) {
  let fence: string | null = null;
  return md.split('\n').map(line => {
    const f = line.match(/^\s{0,3}(`{3,}|~{3,})/);
    if (f) { if (!fence) fence = f[1][0]; else if (f[1][0] === fence) fence = null; return line; }
    if (fence) return line;
    return line.replace(/^(#{1,6})(?=\s)/, h => '#'.repeat(Math.min(6, h.length + 2)));
  }).join('\n');
}
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
const plain = (value: string) => value.replace(/\s+/g, ' ').trim();
const releaseFor = (w: Worker) => w.release ? { tag: w.release.tag, publishedAt: w.release.published_at ?? null,
  url: `${w.repo_url}/releases/tag/${encodeURIComponent(w.release.tag)}` } : null;

export function authenticationFor(w: Worker) {
  const mode = w.facets.credentialsOptional ? 'optional' : w.facets.needsCredentials ? 'required' : 'none_declared';
  return { mode, guidance: ATTACH_CREDENTIALS[w.slug]?.guidance ?? DISCOVERY_CREDENTIALS[w.slug]?.guidance ?? OPTIONAL_CREDENTIALS[w.slug] ?? (mode === 'required'
    ? 'Supply your own service credentials or required connection options before querying protected data.'
    : 'No service credentials are declared by this connector. Individual datasets, input files or deployments may have their own prerequisites.'),
  interpretation: 'Secret parameter required flags describe the upstream declaration; they do not override the service-level mode above. Keep secrets in environment variables or the deployment secret store. SQL values in angle brackets are placeholders, not automatic environment lookups. Native DuckDB and Haybarn 2.0.1 do not provide a SQL getenv() function, even when worker-supplied snippets mention it. Read environment variables in your application and pass credential values through client parameter bindings (for example, Python con.execute("CREATE SECRET stripe (TYPE stripe, api_key ?)", [os.environ["STRIPE_API_KEY"]]) after attaching the connector. Omit unused optional parameters and keep real values out of saved SQL and logs.',
  secrets: w.credentials.map(c => ({ type: c.type, description: c.description, documentation: c.docUrl,
    parameters: c.params, requiredBy: c.neededBy.map(f => f.name), createSql: c.createSql })) };
}

export function connectorExport(w: Worker) {
  const hosted = hostedWorker(w.repo);
  const lead = leadExampleFor(w);
  const captured = lead?.result;
  return {
    schemaVersion: 1, resourceType: 'connector', slug: w.slug, name: w.name, catalog: w.catalog,
    description: w.blurb, language: w.language, categories: w.categoryIds, repository: w.repo_url, license: w.license ?? null,
    generatedAt, runtime: ORCHARD_RUNTIME, release: releaseFor(w), links: connectorLinks(w.slug),
    authentication: authenticationFor(w),
    deployment: {
      local: { methods: w.installMethods.filter(m => m.id !== 'hosted'), pinnedMethods: pinnedInstallMethods(w) },
      selfHost: { instructions: w.repo_url, connectionGuide: absolute('/vgi/connect-to-a-worker/'),
        guidance: w.slug === 'pdf-extractor'
          ? 'Use github-auto://Query-farm/vgi-pdf-extractor to run the worker locally over stdio and read your own files. HTTP and launch mode serve only the bundled PDF.'
          : 'Deploy using the connector repository instructions and use its supported HTTP or SSH transport. Replace example URLs with your actual deployment; configure its authentication.' },
      queryFarm: { available: Boolean(hosted), console: hosted ? consoleNewHref(hosted) : null,
        organizationMonthlyMinimumUsd: hosted ? HOSTED_MONTHLY_MINIMUM_USD : null,
        pricing: absolute(`${ORCHARD_ROOT}/hosted/`) },
      publicDemo: w.facets.cloudflare ? { url: w.facets.cloudflare, guidance: 'The public endpoint follows its deployed release. This is separate from a private Query Farm hosted deployment.' } : null,
    },
    setup: { extensions: VGI_SETUP, attachSql: w.attachSql, attachOptions: w.attach_options,
      note: ATTACH_CREDENTIALS[w.slug]?.guidance ?? DISCOVERY_CREDENTIALS[w.slug]?.guidance ?? `Install and load VGI, attach the connector using the catalog alias shown here, then ${w.facets.credentialsOptional ? 'optionally create secrets' : w.facets.needsCredentials ? 'create required secrets' : 'create any secrets your deployment needs'}. Replace placeholders and omit unused optional secret parameters. Satisfy file, network and credential prerequisites before executing a query.` },
    example: lead ? { title: lead.title, sql: lead.sql, requiresCredentials: lead.requiresCredentials ?? null, note: lead.note ?? null,
      objects: objectsInExample(w.catalog, objectsFor(w), lead.sql).map(o => ({ name: `${w.catalog}.${o.schema}.${o.name}`, kind: o.kind, links: o.links })),
      evidence: captured ? { status: 'captured_result', capturedAt: captured.capturedAt, engineVersion: captured.engine_version,
        protocolVersion: captured.protocol_version, releaseTag: captured.release_tag ?? null,
        sample: { columns: captured.columns, types: captured.types, rows: captured.rows, more: captured.more } }
        : lead.image ? { status: 'artifact_available', note: 'A supplied output artifact is linked separately. Its runtime and release provenance are not recorded in this export.' }
        : { status: 'not_captured', note: 'No executed result is recorded for this exact example. Catalog verification does not establish that this query ran.' },
      artifact: lead.image ? { ...lead.image, src: absolute(lead.image.src) } : null } : null,
    objects: { total: objectsFor(w).length, index: connectorLinks(w.slug).objects, search: connectorLinks(w.slug).search },
    agentTasks: w.agent_tasks.slice(0, 8),
    provenance: { generatedAt, repository: w.repo_url, harvest: w.harvest ?? null, catalogVerification: w.verification ?? null,
      interpretation: 'Catalog verification records the harvest environment. It is not proof that every query or current live API call succeeds. Only an example with captured_result has a saved result for that exact SQL.' },
    interpretation: [
      'Missing, null, or undeclared metadata means unknown; do not invent defaults, credential scope, platform support or endpoint URLs.',
      'Search is keyword retrieval, not proof of a capability. Read the exact object declaration before generating SQL.',
      'A table and a table function can have the same name. Preserve parentheses and use the matching overload and schema.',
      'Service credentials, external data availability and deployment authentication are separate requirements.',
    ],
  };
}

export function objectExport(w: Worker, o: AgentObject) {
  return { schemaVersion: 1, resourceType: 'object', connector: w.slug, catalog: w.catalog,
    connectorName: w.name, repository: w.repo_url,
    generatedAt, runtime: ORCHARD_RUNTIME, release: releaseFor(w),
    object: { id: o.id, name: o.name, schema: o.schema, kind: o.kind, description: o.description,
      qualifiedName: [w.catalog, o.schema, o.name].filter(Boolean).join('.'), declaration: o.declaration },
    links: { ...o.links, connector: connectorLinks(w.slug).json, connectorMarkdown: connectorLinks(w.slug).markdown },
    interpretation: 'Declarations preserve the harvested types, arguments, defaults, named flags, result columns and tags. An omitted default is unknown; a present null is a declared null. Example SQL in a declaration is not execution evidence. Read connector setup and authentication before use.' };
}

export const objectPageUrl = (w: Worker, page: number) => page === 1 ? connectorLinks(w.slug).objects
  : absolute(`${ORCHARD_API}/connectors/${w.slug}/objects/page/${page}.json`);
export function objectIndex(w: Worker, page = 1) {
  const objects = objectsFor(w);
  return { schemaVersion: 1, resourceType: 'object_index', connector: w.slug, generatedAt, page, pageSize: OBJECT_PAGE_SIZE,
    total: objects.length, next: page * OBJECT_PAGE_SIZE < objects.length ? objectPageUrl(w, page + 1) : null,
    objects: objects.slice((page - 1) * OBJECT_PAGE_SIZE, page * OBJECT_PAGE_SIZE).map(o => ({
      id: o.id, name: o.name, schema: o.schema, kind: o.kind, links: o.links,
    })) };
}

export function directoryExport() {
  return { schemaVersion: 1, resourceType: 'connector_index', generatedAt, runtime: ORCHARD_RUNTIME,
    search: absolute(`${ORCHARD_API}/search.json?q={query}`),
    connectors: workers.map(w => ({ slug: w.slug, name: w.name, description: w.blurb,
      json: connectorLinks(w.slug).json })) };
}

export function connectorLlms(w: Worker) {
  const links = connectorLinks(w.slug);
  const auth = authenticationFor(w);
  return `# ${w.name} — Orchard connector

> ${plain(w.blurb)}

Use DuckDB or Haybarn ${ORCHARD_RUNTIME.engineVersion} and VGI protocol ${ORCHARD_RUNTIME.protocolVersion}. Service credentials: ${auth.mode}. ${auth.guidance}

## Start here

- [Connector setup](${links.markdown}): Release-pinned recipes, credentials, hosting, example SQL, direct object references and verification evidence in one page. Read this first.
- [JSON alternative](${links.json}): The same setup facts for structured readers. Choose Markdown or JSON; reading both is normally unnecessary.
- [SQL objects](${links.objectsMarkdown}): Every table and function with a link to its compact SQL reference.
- [Search objects](${links.search.replace('{query}', encodeURIComponent(w.catalog))}): Replace q with the required object or capability. Use existing example links before another search.

For hosting, credential or capability questions, stop when the requested facts are established. For SQL, read the compact Markdown reference of each object used; its JSON declaration holds every metadata field if needed. Missing metadata is unknown. Preserve schemas, overloads, table/function forms and named arguments. Saved example results are separate from catalog verification; report whether you executed anything.
`;
}

const cell = (value: unknown) => (value === null || value === undefined ? 'NULL' : typeof value === 'string' ? value : JSON.stringify(value))
  .replaceAll('\\', '\\\\').replaceAll('|', '\\|').replace(/\r?\n/g, '<br>');
/** A saved result as one provenance sentence and a Markdown table; the full object is in the connector JSON. */
function evidenceTable(e: { capturedAt: string; engineVersion: string; protocolVersion: string; releaseTag?: string | null;
  sample: { columns: string[]; types: string[]; rows: unknown[][]; more?: boolean } }, documented: string | null) {
  const { columns, types, rows, more } = e.sample;
  const release = e.releaseTag ? `connector ${e.releaseTag}${documented && documented !== e.releaseTag ? ` (this page documents ${documented})` : ''}` : 'connector release not recorded';
  return [`This exact SQL was run and its result saved: captured ${e.capturedAt} with ${release}, engine ${e.engineVersion}, VGI protocol ${e.protocolVersion}. ${more ? `First ${rows.length} rows; more were returned.` : `All ${rows.length} rows.`}`, '',
    `| ${columns.map((c, i) => `${cell(c)} (${cell(types[i] ?? 'type not recorded')})`).join(' | ')} |`, `| ${columns.map(() => '---').join(' | ')} |`,
    ...rows.map(r => `| ${columns.map((_, i) => cell(r[i])).join(' | ')} |`)];
}

/** One sentence of catalog verification; the full provenance record is in the connector JSON. */
export function verificationSummary(w: Worker) {
  const v = w.verification;
  const env = v?.environment as { engine_version?: string; protocol_version?: string } | null | undefined;
  const result = !v ? 'No catalog verification is recorded for this connector.'
    : `Catalog ${v.verified ? 'verified' : 'verification did not pass'}${v.checked_at ? ` ${v.checked_at.slice(0, 10)}` : ''}: ${v.passed ?? '?'} of ${v.total ?? '?'} examples passed${v.needs_credentials ? ` (${v.needs_credentials} needed credentials)` : ''}${v.location ? ` against \`${v.location}\`` : ''}${env?.engine_version ? ` (engine ${env.engine_version}${env.protocol_version ? `, VGI protocol ${env.protocol_version}` : ''})` : ''}.`;
  return `${result} This does not prove that a new query or today's live service works; only a captured result is evidence that a specific query ran. Missing metadata means unknown. [Full provenance](${connectorLinks(w.slug).json}) is in the JSON alternative.`;
}

export function connectorMarkdown(w: Worker) {
  const doc = connectorExport(w);
  const lines = [`# ${w.name}`, '', `> ${plain(w.blurb)}`, '',
    `This page covers setup, credentials, hosting and verification. The [JSON alternative](${doc.links.json}) has the same setup facts plus the full provenance record; reading both is normally unnecessary.`, '',
    '## Runtime and release', '', `Use DuckDB or Haybarn **${ORCHARD_RUNTIME.engineVersion}** with **VGI protocol ${ORCHARD_RUNTIME.protocolVersion}**.`,
    `Catalog alias: \`${w.catalog}\`. Release: ${doc.release ? `[${doc.release.tag}](${doc.release.url})` : 'unknown'}. Metadata generated: ${generatedAt}.`, '',
    '## Choose where it runs', '',
    '- On your machine: use an installation method below. No Query Farm account is required for local execution.',
    `- Self-host: follow [the connector deployment instructions](${w.repo_url}) and [connection guide](${doc.deployment.selfHost.connectionGuide}). Use your real endpoint and its authentication settings.`,
    doc.deployment.queryFarm.available
      ? `- Query Farm hosted: [create a deployment](${doc.deployment.queryFarm.console}). Hosting has a $${HOSTED_MONTHLY_MINIMUM_USD} monthly minimum per organization; usage and license fees may apply. Copy the deployment-specific ATTACH from the console.`
      : '- Query Farm hosting is not currently offered for this connector.', '',
    ...(doc.deployment.publicDemo ? [`Public demo endpoint: ${doc.deployment.publicDemo.url}. ${doc.deployment.publicDemo.guidance}`, ''] : []),
    // Secret-handling guidance only where there is something secret to handle.
    '## Service credentials and prerequisites', '', doc.authentication.guidance, '',
    ...(doc.authentication.mode !== 'none_declared' || doc.authentication.secrets.length ? [doc.authentication.interpretation, ''] : []),
  ];
  const placeholders = 'Replace placeholders with your own values and omit unused optional parameters.';
  if (doc.authentication.secrets.length) lines.push(ATTACH_CREDENTIALS[w.slug]
    ? 'The secret templates below are an alternative to the API_KEY attach option. Omit API_KEY when using a secret.'
    : DISCOVERY_CREDENTIALS[w.slug]
    ? 'The SQL secrets below are optional for parameterized functions. Workspace tables use the credential supplied during ATTACH or through the worker environment.'
    : doc.authentication.mode === 'required'
    ? `After installing VGI and attaching the connector, create the required secrets below. ${placeholders}`
    : doc.authentication.mode === 'optional'
    ? `Secrets are optional for this connector. To use one, create it after installing VGI and attaching the connector. ${placeholders}`
    : `The connector declares the secret templates below without stating that they are required. ${placeholders}`, '');
  for (const secret of doc.authentication.secrets) {
    lines.push(`### ${secret.type}`, '', secret.description ?? '', ...(secret.documentation ? [`[Credential instructions](${secret.documentation})`] : []), '',
      ...(secret.parameters.length ? ['Parameters:', '', ...secret.parameters.map(secretParameterLine), ''] : []), code(secret.createSql, 'sql'), '');
  }
  if (w.attach_options.length) lines.push('ATTACH options:', '', ...w.attach_options.map(attachOptionLine), '');
  lines.push('## Install the extension', '', 'In stock DuckDB:', '', code(VGI_SETUP.duckdb, 'sql'), '', 'In Haybarn:', '', code(VGI_SETUP.haybarn, 'sql'), '', '## Attach the connector', '');
  const pinned = doc.deployment.local.pinnedMethods.length > 0;
  const methods = pinned ? doc.deployment.local.pinnedMethods : doc.deployment.local.methods;
  const demo = doc.deployment.publicDemo?.url;
  lines.push(pinned ? 'The local recipes below pin the catalog release for repeatability.'
    : methods.length ? 'The recipes below are not pinned to a release.'
    : demo && w.attachSql.includes(demo) ? 'No local installation recipe is published. The ATTACH below uses the public demo endpoint, which follows its deployed release; to pin a release, self-host or use a Query Farm hosted deployment.'
    : 'No local installation recipe is published. Replace the location below with your deployment.', '');
  for (const method of methods) {
    lines.push(`### ${method.label}`, '');
    for (const step of method.steps) lines.push(`**${step.title.replace(/[.:]$/, '')}.**${step.description ? ` ${step.description}` : ''}`, '', code(step.code, step.lang), '');
  }
  if (!methods.length) lines.push(code(w.attachSql, 'sql'), '');
  lines.push(...catalogSection(w, doc.example?.objects[0]?.name ?? null));
  if (doc.example) {
    lines.push(`## ${doc.example.title}`, '', ...(doc.example.note ? [doc.example.note, ''] : []),
      ...(doc.example.requiresCredentials ? ['This example needs the service credentials described above.', '']
        : doc.authentication.mode === 'none_declared' && !doc.authentication.secrets.length ? []
        : ['This example does not declare whether it needs credentials; check the connector requirements above.', '']),
      code(doc.example.sql, 'sql'), '',
      ...doc.example.objects.map(o => `- [${o.name}](${o.links.markdown}) — ${(KIND_LABEL[o.kind] ?? o.kind.replaceAll('_', ' ')).toLowerCase()}: compact SQL reference.`), '',
      `Execution evidence: **${doc.example.evidence.status}**.`, '');
    if (doc.example.evidence.status === 'captured_result') lines.push(...evidenceTable(doc.example.evidence as Parameters<typeof evidenceTable>[0], doc.release?.tag ?? null), '');
    else lines.push(doc.example.evidence.note ?? '', 'Supply the required setup and verify your own execution before claiming success.', '');
    if (doc.example.artifact) lines.push(`[Captured artifact](${doc.example.artifact.src}): ${doc.example.artifact.alt}`, '');
  }
  if (w.doc_md) lines.push('## Connector reference', '', nestHeadings(w.doc_md), '');
  lines.push('## Verification', '', verificationSummary(w), '');
  return lines.join('\n');
}

const KIND_LABEL: Record<string, string> = { table: 'table', view: 'view', table_function: 'table function', table_in_out_function: 'table in-out function',
  scalar_function: 'scalar function', aggregate_function: 'aggregate', macro_function: 'macro', table_macro_function: 'table macro',
  other_function: 'function', setting: 'setting', copy_format: 'COPY format' };
/** First sentence of a description, at most 160 characters; the reference has the rest. */
const summaryOf = (text: string) => {
  const flat = plain(text);
  // A sentence ends at . ! ? before a capital, digit or the end, but not after an abbreviation such as e.g.
  let sentence = flat;
  for (const m of flat.matchAll(/[.!?](?=\s+["'(\[]?[A-Z0-9]|$)/g)) {
    if (/\b(?:e\.g|i\.e|etc|vs|approx|cf|incl|no|ca)$/i.test(flat.slice(0, m.index))) continue;
    sentence = flat.slice(0, m.index + 1);
    break;
  }
  return sentence.length > 160 ? `${sentence.slice(0, 159).replace(/\s+\S*$/, '')}…` : sentence;
};
const flag = (value: boolean | null | undefined, yes: string, no: string, what: string) => value === true ? yes : value === false ? no : `${what} not declared`;
const inlineCode = (text: string) => `\`${text.replaceAll('`', 'ˋ')}\``;
/** One secret parameter per line; every declared field, null meaning "not declared". */
type SecretParameter = { name: string; type?: string | null; required?: boolean | null; redact?: boolean | null; description?: string | null };
function secretParameterLine(p: SecretParameter) {
  const extra = Object.entries(p as Record<string, unknown>).filter(([k]) => !['name', 'type', 'required', 'redact', 'description'].includes(k)).map(([k, v]) => `${k} ${JSON.stringify(v)}`);
  return `- ${inlineCode(p.name)} ${p.type || '(type not declared)'} — ${[flag(p.required, 'required', 'optional', 'required'), flag(p.redact, 'redacted', 'not redacted', 'redaction'), ...extra].join(', ')}${p.description ? `. ${plain(p.description)}` : ''}`;
}
/** One ATTACH option per line; an omitted default is unknown, an empty string is a declared value. */
type AttachOption = { name: string; type?: string | null; description?: string | null; required?: boolean | null; default?: unknown; secret?: boolean | null };
function attachOptionLine(o: AttachOption) {
  const extra = Object.entries(o as Record<string, unknown>).filter(([k]) => !['name', 'type', 'description', 'required', 'default', 'secret'].includes(k)).map(([k, v]) => `${k} ${JSON.stringify(v)}`);
  const facts = [flag(o.required, 'required', 'optional', 'required'), 'default' in o ? `default ${JSON.stringify(o.default)}` : 'default not declared',
    flag(o.secret, 'secret', 'not secret', 'secret flag'), ...extra];
  return `- ${inlineCode(o.name)} ${o.type || '(type not declared)'} — ${facts.join(', ')}${o.description ? `. ${plain(o.description)}` : ''}`;
}

/** Connectors up to this many objects list every object on the setup page. */
export const INLINE_CATALOG_LIMIT = 40;
const KIND_GROUPS: [string, string][] = [['table_function', 'Table functions'], ['table_in_out_function', 'Table in-out functions'], ['table', 'Tables'], ['view', 'Views'],
  ['scalar_function', 'Scalar functions'], ['aggregate_function', 'Aggregate functions'], ['macro_function', 'Macros'], ['table_macro_function', 'Table macros'],
  ['other_function', 'Other functions'], ['setting', 'Settings'], ['copy_format', 'COPY formats']];
const objectName = (o: AgentObject) => [o.schema, o.name].filter(Boolean).join('.');

/** Large connectors list each schema up to this size inline, up to INLINE_OBJECT_BUDGET objects in all. */
export const INLINE_SCHEMA_LIMIT = 40;
export const INLINE_OBJECT_BUDGET = 40;
const kindCounts = (list: AgentObject[]) => KIND_GROUPS.map(([kind, label]) => [label, list.filter(o => o.kind === kind).length] as const)
  .filter(([, n]) => n).map(([label, n]) => `${n} ${(n === 1 ? label.replace(/s$/, '') : label).replace(/^(?!COPY)\w/, c => c.toLowerCase())}`).join(', ');
const entry = (o: AgentObject, withKind: boolean) => {
  const summary = summaryOf(o.description);
  return `- [${objectName(o)}](${o.links.markdown})${withKind ? ` — ${KIND_LABEL[o.kind] ?? o.kind.replaceAll('_', ' ')}${summary ? `. ${summary}` : ''}` : summary ? ` — ${summary}` : ''}`;
};

/** The setup page's catalog: every object inline for small connectors; for large ones, one section
 *  per schema, listing small schemas inline and summarising large ones with links into objects.md. */
function catalogSection(w: Worker, exampleName: string | null) {
  const objects = objectsFor(w);
  const links = connectorLinks(w.slug);
  const search = links.search.replace('{query}', encodeURIComponent(w.catalog));
  const sample = exampleName ?? (() => { const o = objects.find(o => o.kind.endsWith('_function')) ?? objects.find(o => o.schema); return o ? `${w.catalog}.${objectName(o)}` : null; })();
  const out = ['## SQL catalog', '',
    `After ATTACH, the connector's objects live in catalog \`${w.catalog}\`${sample ? `; use full names such as \`${sample}\`` : ''}. Each link opens a compact reference with the exact signature, parameter types and defaults, result columns with units, usage notes and examples. Read the reference of each object you use before writing SQL.`, ''];
  if (!objects.length) out.push('No SQL objects are declared.', '');
  else if (objects.length <= INLINE_CATALOG_LIMIT) {
    const groups = KIND_GROUPS.map(([kind, label]) => [label, objects.filter(o => o.kind === kind)] as const).filter(([, list]) => list.length);
    const other = objects.filter(o => !KIND_GROUPS.some(([kind]) => kind === o.kind));
    if (other.length) groups.push(['Other objects', other]);
    for (const [label, list] of groups) out.push(`### ${label}`, '', ...list.map(o => entry(o, false)), '');
    out.push(`Summaries are the first sentence of each description. The same list is at [objects.md](${links.objectsMarkdown}); you can also [search this connector](${search}) or use the [JSON index](${links.objects}).`, '');
  } else {
    const sections = schemaSections(w);
    const schemas = sections.filter(s => s.name).length;
    if (sections.length > SCHEMA_SECTION_LIMIT) {
      out.push(`${objects.length} objects in ${plural(schemas, 'schema')}: ${kindCounts(objects)}.`, '',
        `- [Schema index](${schemaIndexUrl(w.slug, 1)}): one line per schema with what it covers, its object counts and a link to its objects (${schemaIndexPages(w).length} pages).`,
        `- [Search this connector](${search}): replace q with a service, resource or column word.`,
        `- [Full object list](${links.objectsMarkdown}) in catalog order (${objectListLayout(w).length} pages).`, '');
    } else {
      // Inline the smallest schemas first, within the budget; order on the page stays the catalog's.
      const inline = new Set<string>();
      let budget = INLINE_OBJECT_BUDGET;
      for (const s of [...sections].sort((a, b) => a.list.length - b.list.length)) {
        if (s.list.length <= INLINE_SCHEMA_LIMIT && s.list.length <= budget) { inline.add(s.name); budget -= s.list.length; }
      }
      out.push(`${objects.length} objects in ${plural(schemas, 'schema')}: ${kindCounts(objects)}. Schemas listed in full below have every object linked; larger schemas link into the [full object list](${links.objectsMarkdown}) (${objectListLayout(w).length} pages).`, '');
      for (const s of sections) {
        out.push(`### ${s.name ? `\`${s.name}\`` : 'Settings and COPY formats'}${s.comment ? ` — ${plain(s.comment).replace(/[.;:]+$/, '')}` : ''}`, '');
        out.push(...(inline.has(s.name) ? s.list.map(o => entry(o, true)) : [`${kindCounts(s.list)}. ${s.browse}, or [search this connector](${search}) with a resource or column word.`]), '');
      }
      out.push(`Summaries are the first sentence of each description. The [JSON index](${links.objects}) serves structured readers. Search matches are candidates, not capability guarantees.`, '');
    }
  }
  out.push('For questions about hosting, credentials or supported operations, stop once this page answers them; reading object references is unnecessary.', '');
  return out;
}

/** Above this many schemas, the setup page links a schema index instead of a section per schema. */
export const SCHEMA_SECTION_LIMIT = 16;
/** Schemas in catalog order, settings and COPY formats (no schema) last, each with a link into the object list. */
function schemaSections(w: Worker) {
  const objects = objectsFor(w);
  const pageOf = new Map<string, number>();
  objectListLayout(w).forEach((page, i) => { for (const o of page) pageOf.set(o.id, i + 1); });
  return [...w.schemas.map(s => ({ name: s.name, comment: s.comment ?? '', list: objects.filter(o => o.schema === s.name) })),
    { name: '', comment: '', list: objects.filter(o => !o.schema) }].filter(s => s.list.length).map(s => {
    const first = pageOf.get(s.list[0].id) ?? 1, last = pageOf.get(s.list.at(-1)!.id) ?? first;
    return { ...s, browse: `Browse them on [object list page ${first}](${objectListUrl(w.slug, first)})${last > first ? ` through ${last}` : ''}` };
  });
}
export const schemaIndexUrl = (slug: string, page: number) => absolute(`${ORCHARD_ROOT}/connectors/${slug}/${page === 1 ? 'schemas' : `schemas-${page}`}.md`);
/** Schema index pages for connectors with more than SCHEMA_SECTION_LIMIT schemas; empty otherwise. */
export function schemaIndexPages(w: Worker) {
  const sections = schemaSections(w);
  if (sections.length <= SCHEMA_SECTION_LIMIT) return [];
  const lines = sections.map(s => `- ${s.name ? `\`${s.name}\`` : 'Settings and COPY formats'}${s.comment ? ` — ${plain(s.comment).replace(/[.;:]+$/, '')}` : ''}. ${kindCounts(s.list)}. ${s.browse}.`);
  const pages: string[][] = [];
  let page: string[] = [], size = 1200;
  for (const l of lines) {
    if (page.length && size + l.length + 1 > REFERENCE_BUDGET) { pages.push(page); page = []; size = 1200; }
    page.push(l); size += l.length + 1;
  }
  if (page.length) pages.push(page);
  const links = connectorLinks(w.slug);
  return pages.map((items, i) => {
    const nav = [...(i > 0 ? [`[previous page](${schemaIndexUrl(w.slug, i)})`] : []), ...(i < pages.length - 1 ? [`[next page](${schemaIndexUrl(w.slug, i + 2)})`] : [])];
    return [`# ${w.name}: schemas${pages.length > 1 ? ` (page ${i + 1} of ${pages.length})` : ''}`, '',
      `${sections.filter(s => s.name).length} schemas in catalog \`${w.catalog}\`. Each schema links to the object-list pages holding its objects; every object there links to its compact SQL reference.`, '',
      `[Connector setup](${links.markdown}) · [search objects](${links.search.replace('{query}', encodeURIComponent(w.catalog))})${nav.length ? ` · ${nav.join(' · ')}` : ''}`, '',
      ...items, ''].join('\n');
  });
}

/** Markdown pages listing every SQL object with a link to its compact reference. */
const layouts = new WeakMap<Worker, AgentObject[][]>();
/** Objects split into object-list pages within the reference budget. */
function objectListLayout(w: Worker) {
  let pages = layouts.get(w);
  if (pages) return pages;
  pages = [];
  let page: AgentObject[] = [], size = 1200;
  for (const o of objectsFor(w)) {
    const n = entry(o, true).length + 1;
    if (page.length && size + n > REFERENCE_BUDGET) { pages.push(page); page = []; size = 1200; }
    page.push(o); size += n;
  }
  if (page.length || !pages.length) pages.push(page);
  layouts.set(w, pages);
  return pages;
}
export function objectListPages(w: Worker) {
  const objects = objectsFor(w);
  const pages = objectListLayout(w).map(page => page.map(o => entry(o, true)));
  const links = connectorLinks(w.slug);
  return pages.map((items, i) => {
    const nav = [...(i > 0 ? [`[previous page](${objectListUrl(w.slug, i)})`] : []), ...(i < pages.length - 1 ? [`[next page](${objectListUrl(w.slug, i + 2)})`] : [])];
    return [`# ${w.name}: SQL objects${pages.length > 1 ? ` (page ${i + 1} of ${pages.length})` : ''}`, '',
      `${objects.length} objects in catalog \`${w.catalog}\`. Each link opens a compact SQL reference: signature, parameters, defaults, result columns, usage notes and examples, with links to the full JSON declaration. Summaries below are the first sentence of each description.`, '',
      `[Connector setup](${links.markdown}) · [search objects](${links.search.replace('{query}', encodeURIComponent(w.catalog))})${nav.length ? ` · ${nav.join(' · ')}` : ''}`, '',
      ...(items.length ? items : ['No SQL objects are declared.']), ''].join('\n');
  });
}

export function objectMarkdown(w: Worker, o: AgentObject) {
  return objectResourceMarkdown(objectExport(w, o));
}

export function orchardLlms() {
  return `# Orchard

> Orchard is Query.Farm’s catalog of released VGI connectors for querying services, files, models and libraries from DuckDB or Haybarn.

Run on your machine, self-host, or use Query Farm hosting where offered. Use engine ${ORCHARD_RUNTIME.engineVersion} and VGI protocol ${ORCHARD_RUNTIME.protocolVersion}. Credentials and hosting vary by connector.

## Find the answer

1. If you know the connector slug, read https://query.farm/products/orchard/connectors/{slug}/index.md directly. Otherwise [search connectors](${absolute(`${ORCHARD_API}/search.json?q=weather%20forecast`)}) with a short service or task phrase, then follow the selected result’s Markdown link. If a guessed slug is unavailable, use search.
2. Read one connector setup format: index.md or the JSON alternative. Both include release pins, install recipes, credentials, hosting and verification evidence. Reading both is normally unnecessary.
3. For hosting, authentication or supported-operation questions, stop once the requested facts are established. Do not generate unsolicited SQL or inspect unrelated objects.
4. For SQL, follow exact object links already provided by the connector example or search result, or the connector's objects.md list. If needed, search with kind=object and connector={slug}. Read each object's compact Markdown reference (its JSON declaration has every metadata field); preserve schemas, table/function forms, overloads, types and named arguments.
5. Cite the references used. Execute only when requested and prerequisites are available; otherwise state what remains unverified.

## Search and reference

Search accepts q, kind=connector (default) or object, connector (optional slug), and limit (1–${LIMITS.maxResults}; default ${LIMITS.defaultResults}). Follow next for another page. Empty results are not proof that a capability is unsupported; try another short phrase. Keyword matches are candidates, not capability guarantees.

- [Full search contract](${absolute(`${ORCHARD_ROOT}/agents/index.md`)}): Parameter limits, cursor errors and detailed workflow. Consult when needed; it is not a required first step.
- [Connector directory](${absolute(`${ORCHARD_API}/connectors.json`)}): Names, descriptions and metadata links when browsing is needed.
- [Orchard overview](${absolute(`${ORCHARD_ROOT}/index.md`)}): General deployment choices.

## Evidence

Missing metadata is unknown. Service credentials and deployment authentication are separate. Only captured_result marks saved execution evidence for that exact example; catalog verification does not verify a new query. Never infer write capability from an object’s name or claim execution when only documentation was read.
`;
}

export function orchardMarkdown() {
  return `# Orchard\n\nQuery APIs, files, models and libraries from DuckDB with released VGI connectors.\n\n- Run on your machine with no Query Farm account.\n- Self-host using the connector repository’s deployment instructions.\n- Choose Query Farm hosting where the connector metadata says it is available. Hosting has a $${HOSTED_MONTHLY_MINIMUM_USD} monthly minimum per organization; see [hosting and pricing](${absolute(`${ORCHARD_ROOT}/hosted/`)}).\n\nUse DuckDB or Haybarn ${ORCHARD_RUNTIME.engineVersion} and VGI protocol ${ORCHARD_RUNTIME.protocolVersion}. Service credentials and input data requirements vary by connector.\n\nStart with [agent discovery](${absolute(`${ORCHARD_ROOT}/llms.txt`)}), [bounded search](${absolute(`${ORCHARD_API}/search.json?q=weather`)}), or [connector directory](${absolute(`${ORCHARD_API}/connectors.json`)}). Each connector supplies its own llms.txt, setup Markdown, structured JSON, a Markdown list of SQL objects, and compact per-object references backed by complete JSON declarations.\n`;
}

export function agentGuideMarkdown() {
  return `# Use Orchard with an agent\n\n## Workflow\n\n1. If the connector slug is known, open /products/orchard/connectors/{slug}/index.md directly. Otherwise translate the user’s task into a short service, capability or column search at [search](${absolute(`${ORCHARD_API}/search.json?q=weather%20forecast`)}). Read results as candidates; keyword matches are not capability guarantees.\n2. Read one format: the connector’s Markdown setup or JSON metadata. Both include pinned recipes and provenance; fetching both is normally unnecessary. For hosting, authentication or capability questions, stop once the requested facts are established without inventing SQL or exploring unrelated objects. Confirm engine ${ORCHARD_RUNTIME.engineVersion}, VGI protocol ${ORCHARD_RUNTIME.protocolVersion}, deployment availability, required credentials, platforms and input files. Ask for missing choices when they affect the solution.\n3. For SQL tasks, follow exact object links already provided by the example or search result. If needed, search with kind=object and connector=<slug>, or browse the paginated object index. Read the compact Markdown reference of each needed object; it links to all examples, declared metadata and the complete JSON declaration. Preserve function parentheses, schema names, overload argument types and named arguments. Missing defaults and flags are unknown.\n4. When execution is requested and prerequisites are available, install the extension and attach the released connector using a supported recipe, and satisfy service/deployment authentication separately. Pin a release for production. Public demo URLs follow the deployed release.\n5. Write a query suited to the task. Examples with captured_result have saved execution evidence; other examples do not. Run and inspect a meaningful result when the runtime, credentials and data are available. If execution is unavailable, say that explicitly and list what is needed to verify it.\n6. Cite the connector and exact object references. Report the selected release, runtime, prerequisites, SQL and what you actually verified. Do not infer write operations from names such as refunds or payments: inspect the documented operation.\n\n## Search API\n\nGET ${absolute(`${ORCHARD_API}/search.json`)}\n\n| Parameter | Contract |\n| --- | --- |\n| q | Required; at most ${LIMITS.queryCharacters} characters and ${LIMITS.queryTerms} searchable terms. Use short phrases rather than a full conversation. |\n| kind | connector (default) or object. |\n| connector | Optional exact connector slug, especially useful with kind=object. |\n| limit | Integer 1–${LIMITS.maxResults}; default ${LIMITS.defaultResults}. |\n| cursor | Opaque cursor returned in nextCursor. Keep q, kind, connector and limit unchanged, or simply follow next. |\n\nResponses have schemaVersion, indexVersion, generatedAt, total, returned, hasMore, nextCursor, next and results. Descriptions are at most ${LIMITS.descriptionCharacters} characters; the entire JSON response is at most ${LIMITS.responseBytes} bytes. If the byte budget shortens a page, next still resumes after the last returned result. Search is keyword/prefix matching with a limited typo fallback. It is not semantic search.\n\nA connector result has links to llms.txt, Markdown and JSON. An object result adds exact object Markdown and JSON links. A matched object under a connector result explains why that connector matched.\n\nInvalid parameters return 400 with error.code and error.message. A cursor from a changed index returns 409 stale_cursor: restart without cursor. Unavailable index data returns 503 data_unavailable: retry later. Unsupported methods return 405. An empty successful result is different from an error. Try a shorter phrase, a service name, or a known column; do not interpret no match as proof that a capability cannot exist.\n\n## Browsing and provenance\n\nThe [compact directory](${absolute(`${ORCHARD_API}/connectors.json`)}) links to each connector. Connector object indexes contain ${OBJECT_PAGE_SIZE} entries per page and a next link. Fetch the few declarations relevant to the task. The older [bulk catalog](${absolute(`${ORCHARD_ROOT}/connectors/catalog.json`)}) remains available for compatibility.\n\nConnector JSON separates service-level authentication, declared secret parameters, available hosting, exact installation recipes and per-example evidence. Object JSON preserves every harvested overload, argument, default, named flag, result column, table column and tag. Null or missing metadata is not permission to invent a value. A connector’s catalogVerification describes its harvest; it does not verify a new query against today’s live service.\n`;
}

export function machineResponse(body: unknown, type: 'json' | 'markdown' | 'text' = 'json') {
  return new Response(type === 'json' ? JSON.stringify(body) : String(body), { headers: {
    'Content-Type': `${type === 'json' ? 'application/json' : type === 'markdown' ? 'text/markdown' : 'text/plain'}; charset=utf-8`,
    'Content-Signal': 'search=yes, ai-input=yes, ai-train=no', 'X-Content-Type-Options': 'nosniff',
  } });
}
