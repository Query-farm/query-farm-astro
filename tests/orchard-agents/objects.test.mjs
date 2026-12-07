import test from 'node:test';
import assert from 'node:assert/strict';
import { createObjectHandler, objectAssetPath } from '../../src/lib/orchard/object-resources.ts';
import { objectResourceId } from '../../src/lib/orchard/agent-links.ts';
import { objectsInExample } from '../../src/lib/orchard/agent-objects.ts';

const id = objectResourceId('main', 'scalar_function', 'contrast_ratio');
const object = { connector: 'color', connectorName: 'Color', repository: 'https://github.com/Query-farm/vgi-color', generatedAt: '2026-12-01',
  runtime: { engineVersion: '2.0.1', protocolVersion: '3.4' }, release: { tag: 'v0.6.0' },
  object: { qualifiedName: 'color.main.contrast_ratio', kind: 'scalar_function', description: 'WCAG contrast', declaration: {} },
  links: { json: 'https://query.farm/object.json', connector: 'https://query.farm/connector.json' }, interpretation: 'Read declarations.' };
const data = slug => ({ schemaVersion: 1, connector: slug, documents: { [id]: { json: JSON.stringify(object) } } });
const path = (slug = 'color', format = 'json') => format === 'json'
  ? `/products/orchard/api/v1/connectors/${slug}/objects/${id}.json`
  : `/products/orchard/connectors/${slug}/objects/${id}.md`;
function fixture(fetcher, manifest) {
  const handler = createObjectHandler();
  let loads = 0;
  const request = (pathname, method = 'GET') => handler({ request: new Request(`https://query.farm${pathname}`, { method }),
    env: { ASSETS: { fetch: async url => {
      // Connectors at the default shard count publish no shards.json.
      if (url.pathname.endsWith('/shards.json')) return manifest ? manifest(url) : new Response('', { status: 404 });
      loads++;
      return fetcher ? fetcher(url, loads) : Response.json(data('color'));
    } } } });
  return { request, loads: () => loads };
}
test('object JSON and Markdown share one load, preserve content and support HEAD', async () => {
  const api = fixture();
  const [json, md] = await Promise.all([api.request(path()), api.request(path('color', 'md'))]);
  assert.deepEqual(await json.json(), object);
  assert.match(await md.text(), /# Color: color.main.contrast_ratio/);
  assert.match(md.headers.get('content-type'), /text\/markdown/);
  assert.equal(api.loads(), 1);
  assert.equal(await (await api.request(path(), 'HEAD')).text(), '');
  assert.equal((await api.request(path(), 'POST')).status, 405);
  assert.equal(api.loads(), 1);
});
test('missing objects are 404 and transient or malformed data can retry', async () => {
  const api = fixture();
  assert.equal((await api.request(path().replace(id, 'made-up'))).status, 404);
  for (const bad of [new Response('', { status: 503 }), new Response('bad JSON'), Response.json({ schemaVersion: 2 })]) {
    const flaky = fixture((_url, count) => count === 1 ? bad : Response.json(data('color')));
    assert.equal((await flaky.request(path())).status, 503);
    assert.equal((await flaky.request(path())).status, 200);
  }
  assert.equal((await fixture(() => new Response('', { status: 404 })).request(path())).status, 404);
});
test('cached shards are evicted after eight entries', async () => {
  const api = fixture(url => Response.json(data(url.pathname.split('/')[2])));
  for (let i = 0; i < 9; i++) assert.equal((await api.request(path(`worker-${i}`))).status, 200);
  assert.equal(api.loads(), 9);
  await api.request(path('worker-0'));
  assert.equal(api.loads(), 10);
});
test('IDs distinguish kinds, punctuation and empty schemas', () => {
  const ids = [['main', 'table', 'a-b'], ['main', 'table_function', 'a-b'], ['main', 'table', 'a.b'], ['', 'setting', 'a-b']]
    .map(([s, k, n]) => objectResourceId(s, k, n));
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ids.every(id => /^[A-Za-z0-9_.-]+$/.test(id)));
});

test('example links distinguish tables, functions and schemas without linking text literals', () => {
  const objects = [
    { id: 'table', schema: 'main', name: 'items', kind: 'table' },
    { id: 'function', schema: 'main', name: 'items', kind: 'table_function' },
    { id: 'other-schema', schema: 'api', name: 'items', kind: 'table_function' },
  ];
  assert.deepEqual(objectsInExample('demo', objects,
    `SELECT 'demo.api.items()' FROM demo.main.items; -- demo.api.items()\nSELECT * FROM "demo"."main"."items"(); /* demo.api.items() */`).map(o => o.id), ['table', 'function']);
  assert.deepEqual(objectsInExample('demo', objects, 'SELECT * FROM another.main.items()'), []);
  assert.deepEqual(objectsInExample('demo', objects, 'SELECT * FROM demo.api.items(), demo.api.items()').map(o => o.id), ['other-schema']);
});

test('a large connector publishes its shard count and the handler loads the right shard', async () => {
  const seen = [];
  const api = fixture(url => { seen.push(url.pathname); return Response.json(data('aws')); },
    () => Response.json({ schemaVersion: 1, connector: 'aws', shards: 23 }));
  const res = await api.request(path('aws'));
  assert.equal(res.status, 200);
  assert.deepEqual(seen, [objectAssetPath('aws', id, 23)]);
});
test('a transient shards.json failure is a retryable 503, not a wrong-shard 404', async () => {
  let fail = true;
  const api = fixture(() => Response.json(data('aws')),
    () => (fail ? new Response('', { status: 503 }) : Response.json({ schemaVersion: 1, connector: 'aws', shards: 23 })));
  assert.equal((await api.request(path('aws'))).status, 503);
  fail = false;
  assert.equal((await api.request(path('aws'))).status, 200);
});
