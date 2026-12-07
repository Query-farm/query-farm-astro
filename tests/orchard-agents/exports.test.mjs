import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import Ajv2020 from 'ajv/dist/2020.js';
import { catalogFileSchema } from '../../src/data/vgi-workers/schema.ts';
import { objectLinks } from '../../src/lib/orchard/agent-links.ts';
import { objectAssetPath, shardManifestPath } from '../../src/lib/orchard/object-resources.ts';
import { objectResourceMarkdown } from '../../src/lib/orchard/object-markdown.ts';
import { readCatalog } from '../../scripts/vgi-workers/catalog-store.mjs';

const ROOT = '/products/orchard';
const file = path => resolve('dist', `.${new URL(path, 'https://query.farm').pathname}`);
const bundles = new Map();
const objectMatch = path => new URL(path, 'https://query.farm').pathname.match(/^\/products\/orchard\/(?:api\/v1\/)?connectors\/([^/]+)\/objects\/([^/]+)\.(json|md)$/);
const read = path => {
  const match = objectMatch(path);
  if (!match) return readFileSync(file(path), 'utf8');
  const [, slug, id, format] = match;
  const manifest = file(shardManifestPath(slug));
  const shards = existsSync(manifest) ? JSON.parse(readFileSync(manifest, 'utf8')).shards : undefined;
  const bundlePath = objectAssetPath(slug, id, shards);
  if (!bundles.has(bundlePath)) bundles.set(bundlePath, JSON.parse(readFileSync(file(bundlePath), 'utf8')));
  const doc = bundles.get(bundlePath).documents[id];
  assert.ok(doc, `Missing packed resource ${path}`);
  return format === 'md' ? objectResourceMarkdown(JSON.parse(doc.json)) : doc.json;
};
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
    assert.ok(markdown.includes(JSON.stringify(doc.provenance, null, 2)), `${item.slug}: provenance must not require a second format`);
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
        const markdown = read(item.links.markdown);
        assert.ok(markdown.includes(JSON.stringify(decl, null, 2)), item.links.markdown);
        bounded(markdown, 256 * 1024, item.links.markdown);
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
