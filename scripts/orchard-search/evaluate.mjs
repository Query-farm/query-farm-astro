// Evaluate the built index, optionally through the actual local Pages Function.
// npm run test:orchard-search -- --base-url http://localhost:4420
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { createSearchHandler } from '../../src/lib/orchard/search.ts';
import { SEARCH_PATH, LIMITS } from '../../src/lib/orchard/search-index.ts';

const { values } = parseArgs({ options: {
  'base-url': { type: 'string' },
  asset: { type: 'string', default: 'dist/orchard-search/index.json' },
} });
const serialized = readFileSync(values.asset, 'utf8');
const asset = JSON.parse(serialized);
const handler = createSearchHandler();
const timings = [];
const sizes = [];
const send = async (path, method = 'GET') => values['base-url']
  ? fetch(new URL(path, values['base-url']), { method })
  : handler({ request: new Request(new URL(path, 'https://query.farm'), { method }),
    env: { ASSETS: { fetch: async () => new Response(serialized) } } });
const request = async (params, timed = true) => {
  const path = typeof params === 'string' ? params : `${SEARCH_PATH}?${new URLSearchParams(params)}`;
  const start = performance.now();
  const response = await send(path);
  const body = await response.text();
  const elapsed = performance.now() - start;
  if (timed) timings.push(elapsed);
  assert.equal(response.status, 200, `${path}: ${body}`);
  assert.match(response.headers.get('content-type'), /application\/json/);
  const bytes = Buffer.byteLength(body);
  sizes.push(bytes);
  assert.ok(bytes <= LIMITS.responseBytes, `${bytes} bytes`);
  const data = JSON.parse(body);
  assert.equal(data.indexVersion, asset.indexVersion, 'Preview is serving the current built index');
  assert.ok(data.returned <= data.limit && data.limit <= LIMITS.maxResults);
  assert.equal(data.returned, data.results.length);
  for (const item of data.results) {
    assert.ok(Array.from(item.description).length <= LIMITS.descriptionCharacters);
    assert.ok(item.url.startsWith(`https://query.farm/products/orchard/connectors/${item.connector}/`));
  }
  return { data, elapsed };
};

const first = await request({ q: 'stripe' }, false);
let exactNames = 0;
for (const connector of asset.connectors) {
  const { data } = await request({ q: connector.connector });
  assert.equal(data.results[0]?.connector, connector.connector, `Exact lookup: ${connector.connector}`);
  assert.equal(new Set(data.results.map(r => r.connector)).size, data.results.length);
  exactNames++;
}

// Expected connectors come from their advertised capabilities, not search scores.
const tasks = [
  ['stripe invoices', ['stripe']],
  ['find unpaid invoices in Stripe', ['stripe']],
  ['weather forecast', ['nws', 'open-meteo']],
  ['stock prices', ['yfinance']],
  ['parse addresses', ['libpostal']],
  ['parse street addresses', ['libpostal']],
  ['extract pdf text', ['pdf', 'tika', 'pdf-extractor']],
  ['PDF Catalog', ['pdf-extractor']],
  ['query PDF tables', ['pdf-extractor']],
  ['invoice extraction', ['pdf-extractor']],
  ['read kdb+ files', ['kdb-files']],
  ['sentiment analysis', ['nlp']],
  ['color contrast', ['color']],
  ['nba scores', ['nba']],
  ['github issues', ['github']],
  ['resize images', ['image']],
  ['render charts', ['chart']],
  ['translate text', ['translate']],
  ['validate email', ['conform']],
  ['forecast temperature', ['nws', 'open-meteo']],
  ['detect leaked secrets', ['secretscan']],
  ['convert coordinates', ['proj']],
  ['strpie', ['stripe']],
  ['currency exchange rates', ['ecb', 'yfinance']],
];
const taskResults = [];
for (const [q, expected] of tasks) {
  const { data } = await request({ q });
  const actual = data.results.map(r => r.connector);
  assert.ok(expected.some(slug => actual.includes(slug)), `${q}: expected ${expected}, got ${actual}`);
  taskResults.push({ query: q, results: actual, relevantFirst: expected.includes(actual[0]) });
}

for (const params of [
  { q: 'invoices', kind: 'object', connector: 'stripe' },
  { q: 'amount_remaining', kind: 'object', connector: 'stripe' },
  { q: 'stripe invoices', kind: 'object' },
]) {
  const { data } = await request(params);
  assert.ok(data.results.some(r => r.connector === 'stripe' && r.title === 'invoices'));
  if (params.connector) assert.ok(data.results.every(r => r.connector === params.connector));
}

let next = `${SEARCH_PATH}?q=sql&limit=20`;
const ids = [];
let pages = 0;
while (next) {
  const { data } = await request(next);
  ids.push(...data.results.map(r => r.id));
  assert.equal(new Set(ids).size, ids.length, 'No repeated results across pages');
  assert.ok(ids.length <= data.total);
  pages++;
  next = data.next;
  if (!next) assert.equal(ids.length, data.total, 'Every result is reachable');
}
assert.ok(pages > 1);
const { data: empty } = await request({ q: 'zxqvbnmasdfghjkl' });
assert.equal(empty.total, 0);
for (const suffix of ['q=stripe&limit=21', `q=${'x'.repeat(201)}`, 'q=stripe&connector=missing', 'q=stripe&cursor=bad']) {
  const response = await send(`${SEARCH_PATH}?${suffix}`);
  assert.equal(response.status, 400, suffix);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.ok((await response.json()).error.code);
}
const head = await send(`${SEARCH_PATH}?q=stripe`, 'HEAD');
assert.equal(head.status, 200);
assert.equal(await head.text(), '');
const post = await send(`${SEARCH_PATH}?q=stripe`, 'POST');
assert.equal(post.status, 405);
assert.equal(post.headers.get('allow'), 'GET, HEAD');
const sorted = timings.toSorted((a, b) => a - b);
const round = value => Math.round(value * 100) / 100;
console.log(JSON.stringify({
  runtime: values['base-url'] ?? 'Node handler', indexVersion: asset.indexVersion,
  indexBytes: Buffer.byteLength(serialized), documents: asset.index.documentCount,
  connectorNames: { passed: exactNames, total: asset.connectors.length },
  taskQueries: { total: tasks.length, relevantInTop5: tasks.length, relevantFirst: taskResults.filter(r => r.relevantFirst).length },
  pagination: { pages, uniqueResults: ids.length },
  firstRequestMs: round(first.elapsed),
  warmMs: { median: round(sorted[Math.floor(sorted.length / 2)]), p95: round(sorted[Math.floor(sorted.length * 0.95)]), max: round(sorted.at(-1)) },
  largestResponseBytes: Math.max(...sizes), taskResults,
}, null, 2));
