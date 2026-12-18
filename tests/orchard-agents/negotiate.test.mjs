import test from 'node:test';
import assert from 'node:assert/strict';
import { prefersMarkdown, onRequestConnectorPage } from '../../src/lib/orchard/negotiate.ts';

test('Accept negotiation prefers Markdown only when the client does', () => {
  for (const accept of ['text/markdown', 'text/markdown, text/html;q=0.9, */*;q=0.8', 'text/markdown, text/html, */*',
    'text/markdown;q=0.9, text/*;q=0.5', 'text/markdown, */*', 'text/plain;q=0.5, text/markdown']) assert.ok(prefersMarkdown(accept), accept);
  for (const accept of [null, '', '*/*', 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8', 'text/html, text/markdown',
    'text/markdown;q=0.5, text/html', 'text/markdown;q=0, */*', 'text/*', 'application/json']) assert.ok(!prefersMarkdown(accept), String(accept));
});

const fixture = (asset = new Response('# Setup\n', { headers: { 'Cache-Control': 'public, max-age=0, must-revalidate', ETag: '"abc"' } })) => {
  const calls = [];
  const run = (path, accept, method = 'GET') => onRequestConnectorPage({
    request: new Request(`https://query.farm${path}`, { method, headers: accept ? { Accept: accept } : {} }),
    next: async () => { calls.push(`next ${path}`); return new Response('<!doctype html>', { headers: { 'Content-Type': 'text/html; charset=utf-8', Vary: 'Accept-Encoding' } }); },
    env: { ASSETS: { fetch: async url => { calls.push(`asset ${url.pathname}`); return typeof asset === 'function' ? asset() : asset.clone(); } } },
  });
  return { run, calls };
};

test('connector URLs serve the setup Markdown to Markdown-preferring clients and HTML otherwise', async () => {
  const { run, calls } = fixture();
  const md = await run('/products/orchard/connectors/open-meteo/', 'text/markdown, text/html;q=0.9');
  assert.equal(md.status, 200);
  assert.match(md.headers.get('Content-Type'), /^text\/markdown/);
  assert.equal(md.headers.get('Vary'), 'Accept');
  assert.equal(md.headers.get('Content-Location'), 'https://query.farm/products/orchard/connectors/open-meteo/index.md');
  assert.match(md.headers.get('Link'), /<https:\/\/query\.farm\/products\/orchard\/connectors\/open-meteo\/>; rel="alternate"; type="text\/html"/);
  assert.match(md.headers.get('Link'), /llms\.txt>; rel="describedby"/);
  assert.equal(md.headers.get('ETag'), 'W/"md-abc"');
  assert.equal(await md.text(), '# Setup\n');
  assert.deepEqual(calls, ['asset /products/orchard/connectors/open-meteo/index.md']);

  const html = await run('/products/orchard/connectors/open-meteo/', 'text/html,*/*;q=0.8');
  assert.match(html.headers.get('Content-Type'), /^text\/html/);
  assert.equal(html.headers.get('Vary'), 'Accept-Encoding, Accept');
  assert.match(html.headers.get('Link'), /index\.md>; rel="alternate"; type="text\/markdown"/);
  assert.match(html.headers.get('Link'), /open-meteo\.json>; rel="alternate"; type="application\/json"/);

  const head = await run('/products/orchard/connectors/open-meteo/', 'text/markdown', 'HEAD');
  assert.equal(await head.text(), '');
  assert.match(head.headers.get('Content-Type'), /^text\/markdown/);
});

test('other paths, methods and unknown connectors fall through to the static site', async () => {
  const { run, calls } = fixture(() => new Response('missing', { status: 404 }));
  const unknown = await run('/products/orchard/connectors/nope/', 'text/markdown');
  assert.match(unknown.headers.get('Content-Type'), /^text\/html/);
  assert.equal(unknown.headers.get('Vary'), 'Accept-Encoding, Accept');
  await run('/products/orchard/connectors/category/weather/', 'text/markdown');
  await run('/products/orchard/connectors/open-meteo/', 'text/markdown', 'POST');
  assert.deepEqual(calls, ['asset /products/orchard/connectors/nope/index.md', 'next /products/orchard/connectors/nope/',
    'next /products/orchard/connectors/category/weather/', 'next /products/orchard/connectors/open-meteo/']);
});

test('old PDF Catalog bookmarks redirect to PDF Extractor for browsers and agents', async () => {
  const { run, calls } = fixture();
  for (const accept of ['text/html', 'text/markdown']) {
    const response = await run('/products/orchard/connectors/pdf-catalog/?source=demo', accept);
    assert.equal(response.status, 301);
    assert.equal(response.headers.get('location'), 'https://query.farm/products/orchard/connectors/pdf-extractor/?source=demo');
  }
  assert.deepEqual(calls, []);
});
