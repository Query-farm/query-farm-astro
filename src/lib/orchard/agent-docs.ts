// Build-time exports. Never import this module into a Pages Function bundle.
import { workers, generatedAt, VGI_SETUP, OPTIONAL_CREDENTIALS, DISCOVERY_CREDENTIALS, ATTACH_CREDENTIALS, pinnedInstallMethods, leadExampleFor, type Worker } from '../../data/vgi-workers';
import { hostedWorker, consoleNewHref, HOSTED_MONTHLY_MINIMUM_USD } from './hostable';
import { ORCHARD_RUNTIME } from './runtime';
import { agentObjects, objectsInExample, type AgentObject } from './agent-objects';
import { absolute, ORCHARD_ROOT, ORCHARD_API, connectorLinks } from './agent-links';
import { LIMITS } from './search-index';
import { markdownCode as code, objectResourceMarkdown } from './object-markdown';

export const OBJECT_PAGE_SIZE = 25;
const caches = new WeakMap<Worker, AgentObject[]>();
export function objectsFor(w: Worker) {
  let objects = caches.get(w);
  if (!objects) { objects = agentObjects(w); caches.set(w, objects); }
  return objects;
}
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
        guidance: 'Deploy using the connector repository instructions and use its supported HTTP or SSH transport. Replace example URLs with your actual deployment; configure its authentication.' },
      queryFarm: { available: Boolean(hosted), console: hosted ? consoleNewHref(hosted) : null,
        organizationMonthlyMinimumUsd: hosted ? HOSTED_MONTHLY_MINIMUM_USD : null,
        pricing: absolute(`${ORCHARD_ROOT}/hosted/`) },
      publicDemo: w.facets.cloudflare ? { url: w.facets.cloudflare, guidance: 'The public endpoint follows its deployed release. This is separate from a private Query Farm hosted deployment.' } : null,
    },
    setup: { extensions: VGI_SETUP, attachSql: w.attachSql, attachOptions: w.attach_options,
      note: ATTACH_CREDENTIALS[w.slug]?.guidance ?? DISCOVERY_CREDENTIALS[w.slug]?.guidance ?? 'Install and load VGI, attach the connector using the catalog alias shown here, then create required secrets. Replace placeholders and omit unused optional secret parameters. Satisfy file, network and credential prerequisites before executing a query.' },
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
- [Search objects](${links.search.replace('{query}', encodeURIComponent(w.catalog))}): Replace q with the required object or capability. Use existing example links before another search.
- [Object index](${links.objects}): Paginated references when browsing the available objects is needed.

For hosting, credential or capability questions, stop when the requested facts are established. For SQL, read the exact declaration of each object used; select one of its Markdown or JSON representations. Missing metadata is unknown. Preserve schemas, overloads, table/function forms and named arguments. Saved example results are separate from catalog verification; report whether you executed anything.
`;
}

export function connectorMarkdown(w: Worker) {
  const doc = connectorExport(w);
  const lines = [`# ${w.name}`, '', `> ${plain(w.blurb)}`, '',
    `This page includes setup, release pins, credentials, hosting and verification evidence. [JSON alternative](${doc.links.json}) contains the same setup facts for structured readers; choose one format.`, '',
    '## Runtime and release', '', `Use DuckDB or Haybarn **${ORCHARD_RUNTIME.engineVersion}** with **VGI protocol ${ORCHARD_RUNTIME.protocolVersion}**.`,
    `Catalog alias: \`${w.catalog}\`. Release: ${doc.release ? `[${doc.release.tag}](${doc.release.url})` : 'unknown'}. Metadata generated: ${generatedAt}.`, '',
    '## Choose where it runs', '',
    '- On your machine: use an installation method below. No Query Farm account is required for local execution.',
    `- Self-host: follow [the connector deployment instructions](${w.repo_url}) and [connection guide](${doc.deployment.selfHost.connectionGuide}). Use your real endpoint and its authentication settings.`,
    doc.deployment.queryFarm.available
      ? `- Query Farm hosted: [create a deployment](${doc.deployment.queryFarm.console}). Hosting has a $${HOSTED_MONTHLY_MINIMUM_USD} monthly minimum per organization; usage and license fees may apply. Copy the deployment-specific ATTACH from the console.`
      : '- Query Farm hosting is not currently offered for this connector.', '',
    ...(doc.deployment.publicDemo ? [`Public demo endpoint: ${doc.deployment.publicDemo.url}. ${doc.deployment.publicDemo.guidance}`, ''] : []),
    '## Service credentials and prerequisites', '', doc.authentication.guidance, '', doc.authentication.interpretation, '',
  ];
  if (doc.authentication.secrets.length) lines.push(ATTACH_CREDENTIALS[w.slug]
    ? 'The secret templates below are an alternative to the API_KEY attach option. Omit API_KEY when using a secret.'
    : DISCOVERY_CREDENTIALS[w.slug]
    ? 'The SQL secrets below are optional for parameterized functions. Workspace tables use the credential supplied during ATTACH or through the worker environment.'
    : 'After installing VGI and attaching the connector, create the required secrets using your own values. Replace placeholders and omit unused optional parameters from the templates below.', '');
  for (const secret of doc.authentication.secrets) {
    lines.push(`### ${secret.type}`, '', secret.description ?? '', ...(secret.documentation ? [`[Credential instructions](${secret.documentation})`] : []), '',
      code(secret.parameters), '', code(secret.createSql, 'sql'), '');
  }
  if (w.attach_options.length) lines.push('ATTACH options (exact declarations; omitted defaults are unknown):', '', code(w.attach_options), '');
  lines.push('## Install the extension', '', 'In stock DuckDB:', '', code(VGI_SETUP.duckdb, 'sql'), '', 'In Haybarn:', '', code(VGI_SETUP.haybarn, 'sql'), '', '## Attach the connector', '');
  const methods = doc.deployment.local.pinnedMethods.length ? doc.deployment.local.pinnedMethods : doc.deployment.local.methods;
  lines.push('The local recipes below pin the catalog release for repeatability. A public demo endpoint follows its deployed release.', '');
  for (const method of methods) {
    lines.push(`### ${method.label}`, '');
    for (const step of method.steps) lines.push(step.title, '', ...(step.description ? [step.description, ''] : []), code(step.code, step.lang), '');
  }
  if (!methods.length) lines.push(code(w.attachSql, 'sql'), '');
  if (doc.example) {
    lines.push(`## ${doc.example.title}`, '', ...(doc.example.note ? [doc.example.note, ''] : []),
      `Service credentials required for this example: ${doc.example.requiresCredentials ? 'yes' : 'not declared by this example; check the connector requirements above'}.`, '',
      code(doc.example.sql, 'sql'), '',
      ...doc.example.objects.map(o => `- [${o.name} — ${o.kind}](${o.links.markdown}): exact declaration for this example.`), '',
      `Execution evidence: **${doc.example.evidence.status}**.`, '');
    if (doc.example.evidence.status === 'captured_result') lines.push(code(doc.example.evidence), '');
    else lines.push(doc.example.evidence.note ?? '', 'Supply the required setup and verify your own execution before claiming success.', '');
    if (doc.example.artifact) lines.push(`[Captured artifact](${doc.example.artifact.src}): ${doc.example.artifact.alt}`, '');
  }
  if (w.doc_md) lines.push('## Connector reference', '', w.doc_md.replace(/^# /gm, '### '), '');
  lines.push('## Find the exact SQL object', '', `[Browse ${doc.objects.total} object declarations](${doc.objects.index}) or [search within this connector](${doc.objects.search.replace('{query}', encodeURIComponent(w.catalog))}).`, '',
    'Follow one format of each needed object for complete argument types, defaults, named flags, return columns and examples. Existing links above can replace another search. For questions about hosting, credentials or supported operations, stop once the documentation answers the question; SQL and unrelated object lookups are unnecessary.', '',
    '## Verification and interpretation', '', ...doc.interpretation.map(note => `- ${note}`), `- ${doc.provenance.interpretation}`, '',
    code(doc.provenance), '');
  return lines.join('\n');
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
4. For SQL, follow exact object links already provided by the connector example or search result. If needed, search with kind=object and connector={slug}. Read one Markdown or JSON declaration per object; preserve schemas, table/function forms, overloads, types and named arguments.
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
  return `# Orchard\n\nQuery APIs, files, models and libraries from DuckDB with released VGI connectors.\n\n- Run on your machine with no Query Farm account.\n- Self-host using the connector repository’s deployment instructions.\n- Choose Query Farm hosting where the connector metadata says it is available. Hosting has a $${HOSTED_MONTHLY_MINIMUM_USD} monthly minimum per organization; see [hosting and pricing](${absolute(`${ORCHARD_ROOT}/hosted/`)}).\n\nUse DuckDB or Haybarn ${ORCHARD_RUNTIME.engineVersion} and VGI protocol ${ORCHARD_RUNTIME.protocolVersion}. Service credentials and input data requirements vary by connector.\n\nStart with [agent discovery](${absolute(`${ORCHARD_ROOT}/llms.txt`)}), [bounded search](${absolute(`${ORCHARD_API}/search.json?q=weather`)}), or [connector directory](${absolute(`${ORCHARD_API}/connectors.json`)}). Each connector supplies its own llms.txt, setup Markdown, structured JSON, and complete per-object references.\n`;
}

export function agentGuideMarkdown() {
  return `# Use Orchard with an agent\n\n## Workflow\n\n1. If the connector slug is known, open /products/orchard/connectors/{slug}/index.md directly. Otherwise translate the user’s task into a short service, capability or column search at [search](${absolute(`${ORCHARD_API}/search.json?q=weather%20forecast`)}). Read results as candidates; keyword matches are not capability guarantees.\n2. Read one format: the connector’s Markdown setup or JSON metadata. Both include pinned recipes and provenance; fetching both is normally unnecessary. For hosting, authentication or capability questions, stop once the requested facts are established without inventing SQL or exploring unrelated objects. Confirm engine ${ORCHARD_RUNTIME.engineVersion}, VGI protocol ${ORCHARD_RUNTIME.protocolVersion}, deployment availability, required credentials, platforms and input files. Ask for missing choices when they affect the solution.\n3. For SQL tasks, follow exact object links already provided by the example or search result. If needed, search with kind=object and connector=<slug>, or browse the paginated object index. Read one representation of each needed object: JSON or Markdown. Preserve function parentheses, schema names, overload argument types and named arguments. Missing defaults and flags are unknown.\n4. When execution is requested and prerequisites are available, install the extension and attach the released connector using a supported recipe, and satisfy service/deployment authentication separately. Pin a release for production. Public demo URLs follow the deployed release.\n5. Write a query suited to the task. Examples with captured_result have saved execution evidence; other examples do not. Run and inspect a meaningful result when the runtime, credentials and data are available. If execution is unavailable, say that explicitly and list what is needed to verify it.\n6. Cite the connector and exact object references. Report the selected release, runtime, prerequisites, SQL and what you actually verified. Do not infer write operations from names such as refunds or payments: inspect the documented operation.\n\n## Search API\n\nGET ${absolute(`${ORCHARD_API}/search.json`)}\n\n| Parameter | Contract |\n| --- | --- |\n| q | Required; at most ${LIMITS.queryCharacters} characters and ${LIMITS.queryTerms} searchable terms. Use short phrases rather than a full conversation. |\n| kind | connector (default) or object. |\n| connector | Optional exact connector slug, especially useful with kind=object. |\n| limit | Integer 1–${LIMITS.maxResults}; default ${LIMITS.defaultResults}. |\n| cursor | Opaque cursor returned in nextCursor. Keep q, kind, connector and limit unchanged, or simply follow next. |\n\nResponses have schemaVersion, indexVersion, generatedAt, total, returned, hasMore, nextCursor, next and results. Descriptions are at most ${LIMITS.descriptionCharacters} characters; the entire JSON response is at most ${LIMITS.responseBytes} bytes. If the byte budget shortens a page, next still resumes after the last returned result. Search is keyword/prefix matching with a limited typo fallback. It is not semantic search.\n\nA connector result has links to llms.txt, Markdown and JSON. An object result adds exact object Markdown and JSON links. A matched object under a connector result explains why that connector matched.\n\nInvalid parameters return 400 with error.code and error.message. A cursor from a changed index returns 409 stale_cursor: restart without cursor. Unavailable index data returns 503 data_unavailable: retry later. Unsupported methods return 405. An empty successful result is different from an error. Try a shorter phrase, a service name, or a known column; do not interpret no match as proof that a capability cannot exist.\n\n## Browsing and provenance\n\nThe [compact directory](${absolute(`${ORCHARD_API}/connectors.json`)}) links to each connector. Connector object indexes contain ${OBJECT_PAGE_SIZE} entries per page and a next link. Fetch the few declarations relevant to the task. The older [bulk catalog](${absolute(`${ORCHARD_ROOT}/connectors/catalog.json`)}) remains available for compatibility.\n\nConnector JSON separates service-level authentication, declared secret parameters, available hosting, exact installation recipes and per-example evidence. Object JSON preserves every harvested overload, argument, default, named flag, result column, table column and tag. Null or missing metadata is not permission to invent a value. A connector’s catalogVerification describes its harvest; it does not verify a new query against today’s live service.\n`;
}

export function machineResponse(body: unknown, type: 'json' | 'markdown' | 'text' = 'json') {
  return new Response(type === 'json' ? JSON.stringify(body) : String(body), { headers: {
    'Content-Type': `${type === 'json' ? 'application/json' : type === 'markdown' ? 'text/markdown' : 'text/plain'}; charset=utf-8`,
    'Content-Signal': 'search=yes, ai-input=yes, ai-train=no', 'X-Content-Type-Options': 'nosniff',
  } });
}
