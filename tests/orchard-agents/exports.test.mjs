import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import Ajv2020 from 'ajv/dist/2020.js';
import { catalogFileSchema } from '../../src/data/vgi-workers/schema.ts';
import { objectLinks } from '../../src/lib/orchard/agent-links.ts';
import { objectAssetPath, shardManifestPath, parseObjectResourcePath } from '../../src/lib/orchard/object-resources.ts';
import { objectResourceMarkdown, objectResourcePart } from '../../src/lib/orchard/object-markdown.ts';
import { renderObjectReference, REFERENCE_BUDGET, PART_PATTERN } from '../../src/lib/orchard/object-reference.ts';
import { readCatalog } from '../../scripts/vgi-workers/catalog-store.mjs';

const ROOT = '/products/orchard';
const file = path => resolve('dist', `.${new URL(path, 'https://query.farm').pathname}`);
const bundles = new Map();
// The handler's own parser: readable and ID Markdown addresses, parts, and JSON.
const objectMatch = path => parseObjectResourcePath(new URL(path, 'https://query.farm').pathname);
const read = path => {
  const match = objectMatch(path);
  if (!match) return readFileSync(file(path), 'utf8');
  const { slug, id, part, format } = match;
  const manifest = file(shardManifestPath(slug));
  const shards = existsSync(manifest) ? JSON.parse(readFileSync(manifest, 'utf8')).shards : undefined;
  const bundlePath = objectAssetPath(slug, id, shards);
  if (!bundles.has(bundlePath)) bundles.set(bundlePath, JSON.parse(readFileSync(file(bundlePath), 'utf8')));
  const doc = bundles.get(bundlePath).documents[id];
  assert.ok(doc, `Missing packed resource ${path}`);
  if (part) {
    const text = objectResourcePart(JSON.parse(doc.json), part);
    assert.ok(text, `Missing part ${path}`);
    return text;
  }
  return format === 'md' ? objectResourceMarkdown(JSON.parse(doc.json)) : doc.json;
};
// Compact references compare text case- and whitespace-insensitively: descriptions are
// rendered on one line and a description contained in a richer one is not repeated.
const norm = value => String(value ?? '').replace(/\s+/g, ' ').trim().toLowerCase().replace(/[.;:]+$/, '');
const RENDERED_TAGS = new Set(['vgi.doc_md', 'vgi.example_queries', 'vgi.executable_examples', 'vgi.result_dynamic_columns_md', 'vgi_required_filters']);
const exampleSql = items => items.flatMap(o => [...(o.examples ?? []),
  ...[o.tags?.['vgi.example_queries'], o.tags?.['vgi.executable_examples']].flatMap(v => Array.isArray(v) ? v.map(e => e?.sql) : [])])
  .filter(sql => typeof sql === 'string' && sql.trim());
/** The compact reference plus its parts render every declared fact; the main page keeps signatures and column names. */
function assertCompactCoverage(doc, where) {
  const { main, parts } = renderObjectReference(doc);
  assert.ok(main.length <= REFERENCE_BUDGET, `${where}: compact reference is ${main.length} characters`);
  const top = norm(main), all = norm([main, ...parts.values()].join('\n'));
  const has = (text, what, scope = all) => assert.ok(scope.includes(norm(text)), `${where}: ${what} ${JSON.stringify(String(text).slice(0, 80))}`);
  // Every part is reachable: first pages from the main reference, later pages from the previous page.
  for (const name of parts.keys()) {
    assert.match(name, PART_PATTERN, where);
    const [, base, n] = name.match(/^([a-z]+)(?:-(\d+))?$/);
    const from = n ? parts.get(Number(n) === 2 ? base : `${base}-${Number(n) - 1}`) : main;
    assert.ok(from?.includes(`/${name}.md)`), `${where}: part ${name} is not linked`);
  }
  const d = doc.object.declaration;
  for (const f of d.overloads ?? []) {
    for (const a of f.arguments) {
      if (a.name) has(a.name, 'argument name', top);
      if (a.type) has(a.type, 'argument type', top);
      if (a.default !== null && a.default !== undefined) has(`default ${typeof a.default === 'string' ? a.default : JSON.stringify(a.default)}`, 'default', top);
      if (a.default === null && !(a.is_positional ?? !a.named)) has('default NULL (declared)', 'declared null', top);
      for (const fact of [a.description, a.value_range, a.pattern]) if (fact) has(fact, 'argument fact');
    }
    if (f.return_type && !['table', 'table_in_out', 'table_macro'].includes(f.kind)) has(f.return_type, 'return type', top);
    if (f.macro_definition) has(f.macro_definition, 'macro definition', top);
    for (const c of f.result_columns) {
      if (c.name) has(c.name, 'result column', top);
      if (c.type) has(c.type, 'result column type');
      if (c.description) has(c.description, 'result column description');
    }
    for (const [key] of Object.entries(f.tags ?? {})) if (!RENDERED_TAGS.has(key)) has(key, 'tag');
  }
  if (d.table) {
    for (const c of d.table.columns) { has(c.name, 'column', top); if (c.type) has(c.type, 'column type'); if (c.comment) has(c.comment, 'column comment'); }
    for (const c of d.table.constraints) has(c, 'constraint', top);
    for (const [key] of Object.entries(d.table.tags ?? {})) if (!RENDERED_TAGS.has(key)) has(key, 'tag');
  }
  for (const sql of exampleSql(d.overloads ?? (d.table ? [d.table] : []))) has(sql, 'example');
  if (d.copyFormat) for (const o of d.copyFormat.options) has(o.name, 'COPY option', top);
  if (d.setting) has(d.setting.name, 'setting', top);
  return { main, parts };
}
const json = path => JSON.parse(read(path));
const directory = json(`${ROOT}/api/v1/connectors.json`);
const validate = new Ajv2020({ strict: true, allErrors: true }).compile(json(`${ROOT}/api/v1/resource.schema.json`));
const rawSource = readCatalog();
const source = catalogFileSchema.parse(rawSource);
const hosting = JSON.parse(readFileSync('src/data/vgi-workers/orchard-hostable.json', 'utf8')).workers;
const copy = JSON.parse(readFileSync('src/data/vgi-workers/copy-formats.generated.json', 'utf8')).workers;
const clean = value => JSON.parse(JSON.stringify(value));
// Compare against the harvest too: comparing only parsed values could hide a
// schema that silently drops a new native argument flag or column property.
const preserves = (actual, raw, path) => {
  if (raw === null || typeof raw !== 'object') { assert.deepEqual(actual, raw, path); return; }
  assert.ok(actual && typeof actual === 'object', path);
  if (Array.isArray(raw)) assert.equal(actual.length, raw.length, path);
  for (const [key, value] of Object.entries(raw)) {
    assert.ok(Object.hasOwn(actual, key), `${path}.${key} was dropped`);
    preserves(actual[key], value, `${path}.${key}`);
  }
};
const valid = doc => assert.ok(validate(doc), `${doc.slug ?? doc.connector ?? doc.resourceType}: ${JSON.stringify(validate.errors)}`);
const bounded = (text, bytes, name) => assert.ok(Buffer.byteLength(text) <= bytes, `${name}: ${Buffer.byteLength(text)} > ${bytes} bytes`);
const exists = url => {
  const path = new URL(url).pathname;
  if (path === `${ROOT}/api/v1/search.json`) return;
  if (objectMatch(path)) { read(path); return; }
  assert.ok(existsSync(file(path.endsWith('/') ? `${path}index.html` : path)), `Missing ${url}`);
};

test('every released connector has small discovery, setup, JSON and matching page links', () => {
  valid(directory);
  assert.equal(directory.connectors.length, source.workers.length);
  bounded(read(`${ROOT}/api/v1/connectors.json`), 128 * 1024, 'directory');
  for (const item of directory.connectors) {
    const w = source.workers.find(w => w.slug === item.slug);
    assert.ok(w, item.slug);
    const doc = json(item.json);
    valid(doc);
    assert.deepEqual(doc.runtime, { engineVersion: '2.0.1', protocolVersion: '3.4' });
    for (const secret of doc.authentication.secrets) {
      assert.doesNotMatch(secret.createSql, /\bgetenv\s*\(/i, `${item.slug}: unsupported SQL credential lookup`);
    }
    assert.match(doc.authentication.interpretation, /client parameter bindings/);
    assert.equal(doc.release.tag, w.release.tag);
    assert.equal(doc.deployment.queryFarm.available, Boolean(hosting[w.repo]));
    assert.equal(Boolean(doc.deployment.queryFarm.console), Boolean(hosting[w.repo]));
    assert.deepEqual(doc.setup.attachOptions, clean(w.attach_options));
    assert.deepEqual(doc.provenance.catalogVerification, clean(w.verification));
    assert.match(doc.setup.extensions.duckdb, /INSTALL AND LOAD vgi FROM query\.farm/);
    const llms = read(doc.links.llms);
    const markdown = read(doc.links.markdown);
    bounded(llms, 8192, `${item.slug} llms.txt`);
    bounded(markdown, 96 * 1024, `${item.slug} Markdown`);
    bounded(read(item.json), 96 * 1024, `${item.slug} JSON`);
    assert.ok(llms.includes(doc.links.markdown) && llms.includes(doc.links.json));
    assert.match(markdown, /2\.0\.1/);
    assert.match(markdown, /VGI protocol 3\.4/);
    for (const method of doc.deployment.local.pinnedMethods) {
      for (const step of method.steps) assert.ok(markdown.includes(step.code), `${item.slug}: Markdown must include the pinned ${method.id} recipe`);
    }
    // The catalog comes before the example; small connectors link every object's reference inline.
    const catalogAt = markdown.indexOf('## SQL catalog');
    assert.ok(catalogAt > 0, `${item.slug}: SQL catalog section`);
    if (doc.example) assert.ok(catalogAt < markdown.indexOf(`## ${doc.example.title}`), `${item.slug}: catalog precedes the example`);
    if (doc.objects.total <= 40) {
      const linked = new Set(Array.from(markdown.matchAll(/\]\((https:\/\/query\.farm[^\s)]+\/objects\/[^\s)]+\.md)\)/g), m => m[1]));
      for (let next = doc.objects.index; next; next = json(next).next)
        for (const o of json(next).objects) assert.ok(linked.has(o.links.markdown), `${item.slug}: setup links ${o.name}`);
    }
    // Worker docs nest under "## Connector reference": no h1/h2 of theirs escapes to the page's top level.
    const workerDocs = markdown.indexOf("\n## Connector reference\n");
    if (workerDocs >= 0) {
      const body = markdown.slice(workerDocs + 25, markdown.indexOf('\n## Verification\n')).replace(/^(`{3,}|~{3,})[\s\S]*?^\1/gm, '');
      assert.ok(!/^#{1,2} /m.test(body), `${item.slug}: worker heading escapes the connector reference`);
    }
    // Secret parameters and ATTACH options are lines, not JSON; the secrets intro follows the credential mode.
    assert.ok(!/"redact":|"secret": (true|false)/.test(markdown), `${item.slug}: parameter JSON dump`);
    for (const secret of doc.authentication.secrets) for (const param of secret.parameters) assert.ok(markdown.includes(`- \`${param.name}\` `), `${item.slug}: secret parameter ${param.name}`);
    for (const option of doc.setup.attachOptions) assert.ok(markdown.includes(`- \`${option.name}\` `), `${item.slug}: ATTACH option ${option.name}`);
    if (doc.authentication.mode !== 'required') assert.ok(!markdown.includes('create the required secrets'), `${item.slug}: optional secrets called required`);
    // Large connectors: a section per schema, or a schema index when there are many.
    if (doc.objects.total > 40) {
      const schemas = source.workers.find(x => x.slug === item.slug).schemas.map(x => x.name);
      if (markdown.includes('[Schema index](')) {
        const index = [];
        for (let url = markdown.match(/\[Schema index\]\((https:[^)\s]+)\)/)[1]; url; url = index.at(-1).match(/\[next page\]\((https:[^\s)]+)\)/)?.[1]) {
          index.push(read(url)); bounded(index.at(-1), REFERENCE_BUDGET + 2048, url);
        }
        for (const name of schemas) assert.ok(index.some(page => page.includes(`- \`${name}\``)), `${item.slug}: schema index lists ${name}`);
      } else for (const name of schemas) assert.ok(markdown.includes(`### \`${name}\``), `${item.slug}: schema section ${name}`);
    }
    // A saved result renders as a table with its provenance; the evidence object itself stays in the JSON.
    const evidence = doc.example?.evidence;
    if (evidence?.status === 'captured_result') {
      for (const fact of [evidence.capturedAt, evidence.engineVersion, evidence.protocolVersion, evidence.releaseTag, ...evidence.sample.columns].filter(Boolean))
        assert.ok(markdown.includes(fact), `${item.slug}: evidence ${fact}`);
      const table = markdown.split('\n').filter(l => l.startsWith('| ') && !l.startsWith('| ---'));
      assert.ok(table.length >= evidence.sample.rows.length + 1, `${item.slug}: every saved row is shown`);
      assert.ok(!markdown.includes('"status": "captured_result"'), `${item.slug}: no evidence JSON dump`);
    }
    // Verification is summarised in one sentence matching the provenance record; the record itself stays in the JSON.
    const v = doc.provenance.catalogVerification;
    if (v) {
      assert.ok(markdown.includes(`${v.passed} of ${v.total} examples passed`), `${item.slug}: verification counts`);
      if (v.checked_at) assert.ok(markdown.includes(v.checked_at.slice(0, 10)), `${item.slug}: verification date`);
      if (v.location) assert.ok(markdown.includes(v.location), `${item.slug}: verification location`);
    } else assert.match(markdown, /No catalog verification is recorded/);
    assert.ok(!markdown.includes('"catalogVerification"'), `${item.slug}: provenance JSON belongs in the JSON alternative`);
    if (doc.authentication.mode === 'none_declared' && !doc.authentication.secrets.length)
      assert.ok(!markdown.includes('client parameter bindings'), `${item.slug}: no secret-handling boilerplate without credentials`);
    else assert.match(markdown, /client parameter bindings/, `${item.slug}: secret handling guidance`);
    for (const reference of doc.example?.objects ?? []) {
      const object = json(reference.links.json);
      assert.equal(object.object.qualifiedName, reference.name);
      assert.equal(object.object.kind, reference.kind);
      assert.ok(markdown.includes(reference.links.markdown), `${item.slug}: direct declaration link`);
    }
    assert.doesNotMatch(llms, /illustrative|early preview|2\.0\.0/);
    for (const link of Object.values(doc.links)) exists(link);
    const html = read(`${doc.links.html}index.html`);
    assert.ok(html.includes(`type="text/markdown" href="${doc.links.markdown}"`));
    assert.ok(html.includes(`rel="describedby" href="${doc.links.llms}"`));
    assert.ok(html.includes('Use with an agent'));
    // A plain link outside nav and collapsed details, which text extractors keep.
    const reference = html.match(/<p data-agent-reference[^>]*>([\s\S]*?)<\/p>/);
    assert.ok(reference, `${item.slug}: visible agent reference link`);
    assert.ok(reference[1].includes(`href="${doc.links.markdown}"`) && reference[1].includes('Agent reference'));
    assert.match(reference[1], /compact setup and individual SQL function documentation/);
    assert.ok(markdown.includes(doc.links.objectsMarkdown), `${item.slug}: setup links the object list`);
    assert.ok(llms.includes(doc.links.objectsMarkdown), `${item.slug}: llms.txt links the object list`);
    // The Markdown object list links every object's compact reference, in pages within budget.
    const listed = new Set();
    for (let page = 1, url = doc.links.objectsMarkdown; url; page++) {
      const text = read(url);
      bounded(text, REFERENCE_BUDGET + 2048, url);
      for (const m of text.matchAll(/\]\((https:\/\/query\.farm[^\s)]+\/objects\/[^\s)]+\.md)\)/g)) listed.add(m[1]);
      url = text.match(/\[next page\]\((https:[^\s)]+)\)/)?.[1];
    }
    assert.equal(listed.size, doc.objects.total, `${item.slug}: object list covers every object`);
  }
});

test('every object survives pagination with exact types, defaults, flags and overloads', () => {
  let objectsChecked = 0;
  for (const item of directory.connectors) {
    const w = source.workers.find(w => w.slug === item.slug);
    const rawWorker = rawSource.workers.find(w => w.slug === item.slug);
    const connector = json(item.json);
    const expected = w.schemas.reduce((n, s) => n + s.tables.length + new Set(s.functions.map(f => `${f.kind}:${f.name}`)).size, 0)
      + w.settings.length + (copy[w.repo]?.formats?.length ?? 0);
    const ids = new Set();
    let next = connector.objects.index;
    while (next) {
      const page = json(next);
      valid(page);
      bounded(read(next), 32 * 1024, next);
      assert.equal(page.total, expected, w.slug);
      for (const item of page.objects) {
        assert.ok(!ids.has(item.id), `Duplicate ${w.slug}/${item.id}`);
        ids.add(item.id);
        const doc = json(item.links.json);
        valid(doc);
        assert.deepEqual(doc.links.html, item.links.html);
        assert.equal(doc.object.id, item.id);
        const decl = doc.object.declaration;
        const schema = w.schemas.find(s => s.name === item.schema);
        const rawSchema = rawWorker.schemas.find(s => s.name === item.schema);
        if (decl.table) assert.deepEqual(decl.table, clean(schema.tables.find(t => t.name === item.name && t.kind === item.kind)));
        if (decl.overloads) assert.deepEqual(decl.overloads, clean(schema.functions.filter(f => f.name === item.name && `${f.kind}_function` === item.kind)));
        if (decl.table) preserves(decl.table, rawSchema.tables.find(t => t.name === item.name && t.kind === item.kind), `${w.slug}/${item.id}`);
        if (decl.overloads) preserves(decl.overloads, rawSchema.functions.filter(f => f.name === item.name && `${f.kind}_function` === item.kind), `${w.slug}/${item.id}`);
        if (decl.setting) assert.deepEqual(decl.setting, clean(w.settings.find(s => s.name === item.name)));
        if (decl.copyFormat) {
          const raw = copy[w.repo].formats.find(f => f.name === item.name);
          assert.deepEqual(decl.copyFormat.options, raw.options);
          assert.equal(decl.copyFormat.reads, raw.direction === 'from' || raw.direction === 'both');
          assert.equal(decl.copyFormat.writes, raw.direction === 'to' || raw.direction === 'both');
        }
        // Compact Markdown: every fact once, the main page within budget, the rest in linked parts.
        const markdown = read(item.links.markdown);
        assert.ok(!markdown.includes(JSON.stringify(decl, null, 2)) || markdown.length < 2048, `${item.links.markdown}: declaration dumped as JSON`);
        assert.equal(markdown, assertCompactCoverage(doc, item.links.markdown).main);
        assert.ok(markdown.includes(item.links.json), `${item.links.markdown}: links the complete JSON declaration`);
        // The readable address names this object and resolves to its ID; there is no ID-form Markdown address.
        assert.ok(new URL(item.links.markdown).pathname.startsWith(`${ROOT}/connectors/${w.slug}/objects/${item.kind.replaceAll('_', '-')}/`), item.links.markdown);
        assert.equal(objectMatch(item.links.markdown).id, item.id, item.links.markdown);
        assert.equal(objectMatch(`${ROOT}/connectors/${w.slug}/objects/${item.id}.md`), null);
        bounded(read(item.links.json), 256 * 1024, item.links.json);
        for (const link of Object.values(doc.links)) exists(link);
        objectsChecked++;
      }
      next = page.next;
    }
    assert.equal(ids.size, expected, w.slug);
    assert.equal(connector.objects.total, expected, w.slug);
  }
  assert.ok(objectsChecked > 5800, 'Full fleet coverage, without executing workers');
});

test('Open-Meteo: setup plus one compact function reference fits an agent read and keeps correctness-critical facts', () => {
  const setup = read(`${ROOT}/connectors/open-meteo/index.md`);
  const connector = json(`${ROOT}/api/v1/connectors/open-meteo.json`);
  const objects = [];
  for (let next = connector.objects.index; next; next = json(next).next) objects.push(...json(next).objects);
  for (const name of ['forecast_daily', 'forecast_hourly', 'historical_daily', 'historical_hourly']) {
    const object = objects.find(o => o.name === name && o.kind === 'table_function');
    const reference = read(object.links.markdown);
    assert.ok(reference.length < 12_000, `${name}: ${reference.length}`);
    // Raised from 20,000 when the setup page began listing every object inline.
    assert.ok(setup.length + reference.length < 24_000, `${name}: setup + reference = ${setup.length + reference.length}`);
    for (const fact of ['latitude DOUBLE', 'longitude DOUBLE', 'timezone := VARCHAR', 'temperature_unit', "'fahrenheit' → `[degF]`",
      'UTC', 'fixed UTC offset', 'retrieved_at', 'model_selection', 'utc_offset_seconds', 'response_timezone'])
      assert.ok(reference.includes(fact), `${name}: ${fact}`);
    assert.ok(/timezone := VARCHAR,?\s+-- default "auto"|timezone := VARCHAR,?\s+-- default "GMT"/.test(reference), `${name}: timezone default`);
  }
});

test('GitHub: curated schemas are listed in full, generated REST wrappers are summarised, the token is optional', () => {
  const setup = read(`${ROOT}/connectors/github/index.md`);
  const connector = json(`${ROOT}/api/v1/connectors/github.json`);
  const objects = [];
  for (let next = connector.objects.index; next; next = json(next).next) objects.push(...json(next).objects);
  for (const o of objects.filter(o => o.schema === 'main' || o.schema === 'api')) assert.ok(setup.includes(`](${o.links.markdown})`), o.name);
  assert.match(setup, /### `rest` — All documented GitHub\.com and Enterprise Cloud REST GET operations; complete responses\n\n814 table functions\. Browse them on \[object list page \d+\]/);
  assert.match(setup, /Secrets are optional for this connector/);
  assert.match(setup, /- `token` VARCHAR — optional, redacted\. Personal access token/);
});

test('search results can reach exact object resources including table/function collisions', () => {
  const index = json('/orchard-search/index.json');
  for (const doc of Object.values(index.index.storedFields)) {
    if (doc.kind !== 'object') continue;
    assert.ok(doc.objectId, doc.title);
    const links = objectLinks(doc.connector, doc.objectId, new URL(doc.url).hash.slice(1));
    exists(links.markdown);
    const object = json(links.json);
    assert.equal(object.object.kind, doc.objectType);
    assert.equal(object.links.html, doc.url);
  }
});

test('credential, hosting and execution claims match representative source evidence', () => {
  const connector = slug => json(`${ROOT}/api/v1/connectors/${slug}.json`);
  assert.equal(connector('stripe').authentication.mode, 'required');
  assert.equal(connector('stripe').example.evidence.status, 'not_captured');
  assert.equal(connector('github').authentication.mode, 'optional');
  assert.match(connector('github').authentication.guidance, /anonymously/);
  assert.match(connector('github').authentication.guidance, /GraphQL.*Discussions.*require a token/);
  assert.equal(connector('nba').deployment.queryFarm.available, false);
  assert.equal(connector('color').example.evidence.status, 'captured_result');
  assert.equal(connector('chart').example.evidence.status, 'captured_result');
  assert.equal(connector('chart').example.artifact.src, 'https://query.farm/orchard/examples/chart.png');
  assert.deepEqual(connector('stripe').example.objects.map(o => o.name), ['stripe.main.invoices']);
  assert.deepEqual(connector('chart').example.objects.map(o => o.name), ['chart.main.chart_bar']);
  for (const item of directory.connectors) {
    const doc = json(item.json);
    if (doc.example?.evidence.status === 'captured_result') {
      assert.ok(doc.example.evidence.sample.rows.length);
      assert.equal(doc.example.evidence.engineVersion, '2.0.1');
      assert.match(doc.example.evidence.protocolVersion, /^3\.4(?:\.\d+)?$/);
      assert.ok(doc.example.evidence.capturedAt);
    }
  }
});

test('root discovery and Markdown links resolve without JavaScript', () => {
  const paths = [`${ROOT}/llms.txt`, `${ROOT}/index.md`, `${ROOT}/agents/index.md`,
    ...directory.connectors.flatMap(c => [`${ROOT}/connectors/${c.slug}/llms.txt`, `${ROOT}/connectors/${c.slug}/index.md`])];
  for (const path of paths) {
    const text = read(path);
    for (const match of text.matchAll(/\]\((https:\/\/query\.farm[^\s)]+)\)/g)) exists(match[1]);
  }
  bounded(read(`${ROOT}/llms.txt`), 8192, 'Orchard discovery');
  assert.ok(read('/llms.txt').includes(`${ROOT}/llms.txt`));
  assert.doesNotMatch(read('/vgi/llms.txt'), /skills verify through stock DuckDB 2\.0\.0/);
  assert.ok(read(`${ROOT}/agents/index.md`).includes('stale_cursor'));
});

test('agent references fit within the Pages file and asset budgets', () => {
  const files = readdirSync('dist', { recursive: true, withFileTypes: true }).filter(entry => entry.isFile());
  assert.ok(files.length <= 19_000, `${files.length} files exceeds the deployment budget`);
  // Every object shard, not only the ones this suite happened to read.
  const shardFiles = readdirSync('dist/orchard-agent-data', { recursive: true }).filter(p => String(p).endsWith('.json'));
  assert.ok(shardFiles.length > 0, 'no object shards were built');
  for (const p of shardFiles) bounded(readFileSync(`dist/orchard-agent-data/${p}`, 'utf8'), 5 * 1024 * 1024, `/orchard-agent-data/${p}`);
});
