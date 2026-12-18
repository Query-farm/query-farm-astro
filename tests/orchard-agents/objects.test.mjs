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
  : `/products/orchard/connectors/${slug}/objects/scalar-function/main/contrast_ratio.md`;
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

test('compact reference parts are served from the same stored declaration', async () => {
  const declaration = { overloads: [{ name: 'contrast_ratio', kind: 'scalar', comment: 'WCAG contrast', tags: { 'vgi.category': 'color' }, return_type: 'DOUBLE',
    arguments: [{ name: 'a', type: 'VARCHAR', default: null, named: false, is_positional: true }],
    examples: ['SELECT 1', 'SELECT 2', 'SELECT 3'], result_columns: [] }] };
  const rich = { ...object, object: { ...object.object, declaration },
    links: { ...object.links, markdown: 'https://query.farm/products/orchard/connectors/color/objects/scalar-function/main/contrast_ratio.md' } };
  const api = fixture(() => Response.json({ schemaVersion: 1, connector: 'color', documents: { [id]: { json: JSON.stringify(rich) } } }));
  const main = await api.request(path('color', 'md'));
  const text = await main.text();
  assert.match(text, /color\.main\.contrast_ratio\(\n {2}a VARCHAR\n\) -> DOUBLE/);
  assert.ok(text.includes('/objects/scalar-function/main/contrast_ratio/examples.md'));
  assert.match(main.headers.get('link'), /rel="alternate"; type="application\/json"/);
  const examples = await api.request('/products/orchard/connectors/color/objects/scalar-function/main/contrast_ratio/examples.md');
  assert.equal(examples.status, 200);
  assert.match(await examples.text(), /SELECT 3/);
  assert.match(await (await api.request('/products/orchard/connectors/color/objects/scalar-function/main/contrast_ratio/metadata.md')).text(), /vgi\.category/);
  for (const missing of ['columns', 'examples-2', 'bogus', 'EXAMPLES']) {
    assert.equal((await api.request(`/products/orchard/connectors/color/objects/scalar-function/main/contrast_ratio/${missing}.md`)).status, 404, missing);
  }
  assert.equal(api.loads(), 1);
});

test('readable object addresses decode to IDs without a redirect table', async () => {
  const { readableObjectPath, parseReadableObjectPath, objectLinks } = await import('../../src/lib/orchard/agent-links.ts');
  const { parseObjectResourcePath } = await import('../../src/lib/orchard/object-resources.ts');
  const cases = [['main', 'table_function', 'historical_daily'], ['main', 'table', 'historical_daily'], ['ec2', 'scalar_function', 'a b(c)/d.md'],
    ['', 'setting', 'threads'], ['', 'copy_format', 'pmtiles'], ['Main Schema', 'view', 'naïve']];
  const paths = new Set();
  for (const [schema, kind, name] of cases) {
    const id = objectResourceId(schema, kind, name);
    const path = readableObjectPath(id);
    paths.add(path);
    assert.doesNotMatch(path, /[ ()]/, 'safe inside a Markdown link');
    assert.deepEqual(parseReadableObjectPath(path), { id });
    assert.deepEqual(parseReadableObjectPath(`${path}/examples`), { id, part: 'examples' });
    assert.deepEqual(parseObjectResourcePath(`/products/orchard/connectors/demo/objects/${path}.md`), { slug: 'demo', id, format: 'md' });
    assert.equal(parseObjectResourcePath(`/products/orchard/connectors/demo/objects/${id}.md`), null, 'no ID-form Markdown address');
  }
  assert.equal(paths.size, cases.length, 'a table and a table function with one name keep separate addresses');
  assert.equal(readableObjectPath(objectResourceId('main', 'table_function', 'historical_daily')), 'table-function/main/historical_daily');
  assert.equal(readableObjectPath(objectResourceId('', 'setting', 'threads')), 'setting/threads');
  assert.equal(objectLinks('open-meteo', objectResourceId('main', 'table_function', 'forecast_daily'), 'x').markdown,
    'https://query.farm/products/orchard/connectors/open-meteo/objects/table-function/main/forecast_daily.md');
  for (const bad of ['widget/main/x', 'table/main', 'table/main/x/y/z', 'setting/a/b/c', 'table//x', 'table/main/%E0%A4%A']) assert.equal(parseReadableObjectPath(bad), null, bad);
});

test('the handler serves readable addresses only', async () => {
  const declaration = { overloads: [{ name: 'contrast_ratio', kind: 'scalar', comment: 'WCAG contrast', tags: {}, return_type: 'DOUBLE', arguments: [], examples: ['SELECT 1', 'SELECT 2', 'SELECT 3'], result_columns: [] }] };
  const rich = { ...object, object: { ...object.object, declaration },
    links: { ...object.links, markdown: 'https://query.farm/products/orchard/connectors/color/objects/scalar-function/main/contrast_ratio.md' } };
  const api = fixture(() => Response.json({ schemaVersion: 1, connector: 'color', documents: { [id]: { json: JSON.stringify(rich) } } }));
  const readable = await api.request('/products/orchard/connectors/color/objects/scalar-function/main/contrast_ratio.md');
  assert.equal(readable.status, 200);
  assert.ok((await readable.text()).includes('https://query.farm/products/orchard/connectors/color/objects/scalar-function/main/contrast_ratio/examples.md'), 'parts link readably');
  assert.equal((await api.request('/products/orchard/connectors/color/objects/scalar-function/main/contrast_ratio/examples.md')).status, 200);
  for (const missing of [`${id}`, `${id}/examples`, 'table/main/contrast_ratio', 'scalar-function/main/nope', 'scalar-function/main/contrast_ratio/bogus'])
    assert.equal((await api.request(`/products/orchard/connectors/color/objects/${missing}.md`)).status, 404, missing);
});

test('PDF Extractor preserves the old object URLs for JSON and Markdown', async () => {
  const { request, loads } = fixture();
  for (const format of ['json', 'md']) {
    const response = await request(path('pdf-catalog', format) + '?ref=docs');
    assert.equal(response.status, 301);
    assert.equal(response.headers.get('location'), 'https://query.farm' + path('pdf-extractor', format) + '?ref=docs');
  }
  assert.equal(loads(), 0);
});
