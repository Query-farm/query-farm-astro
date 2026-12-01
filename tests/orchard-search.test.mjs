import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { createSearchHandler } from '../src/lib/orchard/search.ts';
import { buildSearchAsset } from '../src/lib/orchard/search-build.ts';
import { createIndex, LIMITS, SEARCH_PATH, SEARCH_ASSET_PATH, SEARCH_REVISION } from '../src/lib/orchard/search-index.ts';

const document = (connector, overrides = {}) => ({
  id: `connector:${connector}`, kind: 'connector', connector, title: connector,
  description: `Search ${connector} records`, url: `https://query.farm/products/orchard/connectors/${connector}/`,
  exactNames: [connector], exactAliases: [], name: connector, aliases: '', text: '', tasks: '', examples: '', fields: '', parent: connector,
  ...overrides,
});
const asset = documents => ({
  schemaVersion: 1, revision: SEARCH_REVISION, indexVersion: 'a'.repeat(64), generatedAt: '2026-12-01T00:00:00Z',
  connectors: documents.filter(d => d.kind === 'connector').map(({ id, kind, connector, title, description, url }) => ({ id, kind, connector, title, description, url })),
  index: createIndex(documents).toJSON(),
});
const fixtures = [
  document('stripe', { text: 'Payments and billing', tasks: 'Find open invoices', examples: 'Outstanding invoices by customer' }),
  document('yfinance', { aliases: 'stocks quotes yahoo', tasks: 'Daily stock price history', exactAliases: ['yahoo'] }),
  document('large', { text: 'An unrelated large connector', fields: 'stripe stock prices' }),
  document('stripe', { id: 'object:stripe:main:table:invoices', kind: 'object', title: 'invoices', name: 'invoices',
    schema: 'main', objectType: 'table', exactNames: ['invoices'], fields: 'amount_remaining currency customer',
    url: 'https://query.farm/products/orchard/connectors/stripe/#obj-main-invoices' }),
  ...Array.from({ length: 30 }, (_, i) => document('large', { id: `object:large:table:invoice_${i}`, kind: 'object',
    title: `invoice_${i}`, name: `invoice_${i}`, text: 'invoice records', exactNames: [`invoice_${i}`],
    objectType: 'table', url: `https://query.farm/products/orchard/connectors/large/#invoice_${i}` })),
];
const make = (data = asset(fixtures), fetcher) => {
  let loads = 0;
  const handler = createSearchHandler();
  const env = { ASSETS: { fetch: async url => {
    loads++;
    assert.equal(url.pathname, SEARCH_ASSET_PATH);
    return fetcher ? fetcher(loads) : Response.json(data);
  } } };
  return { loads: () => loads, request: async (input, method = 'GET') => {
    const path = typeof input === 'string' ? input : `${SEARCH_PATH}?${new URLSearchParams(input)}`;
    return handler({ request: new Request(new URL(path, 'https://query.farm'), { method }), env });
  } };
};

test('exact connector names outrank incidental mentions, and connectors are distinct', async () => {
  const api = make();
  const data = await (await api.request({ q: 'stripe' })).json();
  assert.equal(data.results[0].connector, 'stripe');
  assert.equal(new Set(data.results.map(r => r.connector)).size, data.results.length);
  assert.equal(data.limit, 5);
  assert.equal(data.kind, 'connector');
});

test('plural wording, aliases, explicit vocabulary and typos retrieve useful connectors', async () => {
  const api = make();
  for (const [q, connector] of [['stock prices', 'yfinance'], ['yahoo', 'yfinance'], ['unpaid invoices', 'stripe'], ['strpie', 'stripe']]) {
    const data = await (await api.request({ q })).json();
    assert.ok(data.results.some(r => r.connector === connector), q);
    if (q === 'strpie') assert.equal(data.matchMode, 'typo');
  }
});

test('object search includes parent connector names, columns, and explicit scoping', async () => {
  const api = make();
  for (const q of ['stripe invoices', 'amount_remaining']) {
    const data = await (await api.request({ q, kind: 'object', connector: 'stripe' })).json();
    assert.equal(data.results[0].title, 'invoices');
    assert.ok(data.results.every(r => r.connector === 'stripe' && r.kind === 'object'));
    assert.equal(data.results[0].objectType, 'table');
    assert.match(data.results[0].url, /#obj-main-invoices$/);
  }
});

test('pagination visits all matches exactly once and terminates', async () => {
  const api = make();
  let next = `${SEARCH_PATH}?q=invoice&kind=object&limit=5`;
  const ids = [];
  let total;
  while (next) {
    const response = await api.request(next);
    assert.equal(response.status, 200);
    const data = await response.json();
    total = data.total;
    assert.ok(data.results.length <= 5);
    assert.equal(data.hasMore, data.next !== null);
    ids.push(...data.results.map(r => r.id));
    next = data.next;
    assert.ok(ids.length <= total);
  }
  assert.equal(ids.length, 31);
  assert.equal(new Set(ids).size, total);
  assert.equal(api.loads(), 1);
});

test('cursors reject a changed query, scope, limit, index, or invalid encoding', async () => {
  const api = make();
  const first = await (await api.request({ q: 'invoice', kind: 'object', limit: '5' })).json();
  for (const change of [{ q: 'stripe' }, { connector: 'stripe' }, { kind: 'connector' }, { limit: '6' }]) {
    const res = await api.request({ q: 'invoice', kind: 'object', limit: '5', cursor: first.nextCursor, ...change });
    assert.equal(res.status, 400);
    assert.equal((await res.json()).error.code, 'cursor_mismatch');
  }
  const updated = asset(fixtures);
  updated.indexVersion = 'b'.repeat(64);
  const stale = await make(updated).request(first.next);
  assert.equal(stale.status, 409);
  assert.equal((await stale.json()).error.code, 'stale_cursor');
  for (const cursor of ['?', 'a', 'e30', '', 'x'.repeat(2049)]) {
    assert.equal((await api.request({ q: 'invoice', cursor })).status, 400);
  }
});

test('invalid requests fail before loading an index; errors remain bounded', async () => {
  const api = make();
  for (const params of [{}, { q: '' }, { q: '...' }, { q: 'the and of' }, { q: 'x'.repeat(201) },
    { q: Array.from({ length: 13 }, (_, i) => `word${i}`).join(' ') }, { q: 'ok', kind: 'table' },
    { q: 'ok', connector: '../stripe' }, ...['0', '21', '-1', '2.5', 'Infinity', '1e1', ''].map(limit => ({ q: 'ok', limit }))]) {
    const res = await api.request(params);
    assert.equal(res.status, 400, JSON.stringify(params));
    assert.equal(res.headers.get('cache-control'), 'no-store');
    assert.ok(Buffer.byteLength(await res.text()) < 1000);
  }
  for (const query of ['q=stripe&q=github', 'q=stripe&surprise=true']) {
    assert.equal((await api.request(`${SEARCH_PATH}?${query}`)).status, 400);
  }
  assert.equal(api.loads(), 0);
});

test('unknown connectors and empty matches have distinct responses', async () => {
  const api = make();
  const unknown = await api.request({ q: 'invoice', connector: 'missing' });
  assert.equal(unknown.status, 400);
  assert.equal((await unknown.json()).error.code, 'unknown_connector');
  const empty = await (await api.request({ q: 'zxqvbnmasdfghjkl' })).json();
  assert.equal(empty.total, 0);
  assert.equal(empty.hasMore, false);
  assert.equal(empty.nextCursor, null);
  assert.deepEqual(empty.results, []);
});

test('byte budget handles Unicode and continues from the last result actually returned', async () => {
  const docs = [document('wide'), ...Array.from({ length: 40 }, (_, i) => document('wide', {
    id: `object:wide:${i}`, kind: 'object', title: `${i} ${'界'.repeat(1000)}`, name: 'wide',
    description: '界'.repeat(300), objectType: 'table',
  }))];
  const api = make(asset(docs));
  let next = `${SEARCH_PATH}?q=wide&kind=object&limit=20`;
  const ids = [];
  while (next) {
    const res = await api.request(next);
    const body = await res.text();
    assert.equal(res.status, 200);
    assert.ok(Buffer.byteLength(body) <= LIMITS.responseBytes);
    const data = JSON.parse(body);
    assert.ok(data.returned > 0 && data.returned < 20);
    ids.push(...data.results.map(r => r.id));
    next = data.next;
    assert.ok(ids.length <= 40);
  }
  assert.equal(new Set(ids).size, 40);
});

test('GET/HEAD agree, unsafe methods fail, and one concurrent load is reused', async () => {
  const api = make();
  const [get, head] = await Promise.all([api.request({ q: 'stripe' }), api.request({ q: 'stripe' }, 'HEAD')]);
  assert.equal(get.status, head.status);
  assert.deepEqual([...get.headers], [...head.headers]);
  assert.equal(await head.text(), '');
  assert.equal(api.loads(), 1);
  assert.match(get.headers.get('content-type'), /application\/json/);
  assert.equal(get.headers.get('content-signal'), 'search=yes, ai-input=yes, ai-train=no');
  const post = await api.request({ q: 'stripe' }, 'POST');
  assert.equal(post.status, 405);
  assert.equal(post.headers.get('allow'), 'GET, HEAD');
  assert.equal(api.loads(), 1);
});

test('failed fetches, JSON parsing, and validation retry on the next request', async () => {
  for (const failure of [() => new Response('', { status: 503 }), () => new Response('bad json'), () => Response.json({ schemaVersion: 1 }), () => { throw new Error('network'); }]) {
    const api = make(undefined, count => count === 1 ? failure() : Response.json(asset(fixtures)));
    const res = await api.request({ q: 'stripe' });
    assert.equal(res.status, 503);
    assert.equal(res.headers.get('retry-after'), '5');
    assert.equal((await res.json()).error.code, 'data_unavailable');
    assert.equal((await api.request({ q: 'stripe' })).status, 200);
    assert.equal(api.loads(), 2);
  }
});

test('build preserves table/function collisions, overload fields, provenance and description bounds', async () => {
  const w = { slug: 'sample', name: 'Sample', repo: 'vgi-sample', catalog: 'sample', displayTitle: 'Sample',
    blurb: '界'.repeat(500), keywords: [], topics: [], categories: [], agent_tasks: ['Compare samples'],
    example_queries: [], settings: [], copyFormats: [], schemas: [{ name: 'main',
      tables: [{ name: 'samples', kind: 'table', columns: [{ name: 'age', type: 'INTEGER' }] }],
      functions: [
        { name: 'samples', kind: 'table', arguments: [{ name: 'first_argument' }], result_columns: [{ name: 'result_column' }], examples: [] },
        { name: 'samples', kind: 'table', arguments: [{ name: 'second_argument' }], result_columns: [], examples: [] },
      ],
    }] };
  const built = buildSearchAsset([w], '2026-12-01', {}, {});
  assert.equal(built.index.documentCount, 3);
  assert.equal(Array.from(built.connectors[0].description).length, 300);
  assert.equal(buildSearchAsset([w], '2026-12-01', {}, {}).indexVersion, built.indexVersion);
  assert.notEqual(buildSearchAsset([{ ...w, agent_tasks: ['Changed content'] }], '2026-12-01', {}, {}).indexVersion, built.indexVersion);
  const api = make(built);
  const results = (await (await api.request({ q: 'samples', kind: 'object' })).json()).results;
  assert.equal(results.length, 2);
  assert.deepEqual(new Set(results.map(r => r.objectType)), new Set(['table', 'table_function']));
  for (const q of ['second_argument', 'result_column']) {
    assert.equal((await (await api.request({ q, kind: 'object' })).json()).results[0].objectType, 'table_function');
  }
});

test('Cloudflare routing includes the endpoint and keeps the data asset static', () => {
  const routes = JSON.parse(readFileSync(new URL('../public/_routes.json', import.meta.url)));
  assert.ok(routes.include.includes(SEARCH_PATH));
  assert.ok(!routes.include.includes(SEARCH_ASSET_PATH));
});
