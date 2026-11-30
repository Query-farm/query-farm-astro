import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { orchardLastmods, withOrchardLastmod } from '../scripts/orchard-sitemap.mjs';

const catalog = JSON.parse(readFileSync(new URL('../src/data/vgi-workers/catalog.generated.json', import.meta.url), 'utf8'));

test('every connector page gets its release date as lastmod', () => {
  const d = orchardLastmods();
  for (const w of catalog.workers) {
    if (!w.release?.published_at) continue;
    assert.equal(d.get(`/products/orchard/connectors/${w.slug}/`), new Date(w.release.published_at).toISOString(), w.slug);
  }
});

test('landing, directory and categories use the newest member release; legal pages their stated date', () => {
  const d = orchardLastmods();
  const newest = catalog.workers.map(w => w.release?.published_at).filter(Boolean).map(s => new Date(s).toISOString()).sort().at(-1);
  assert.equal(d.get('/products/orchard/'), newest);
  assert.equal(d.get('/products/orchard/connectors/'), newest);
  assert.ok([...d.keys()].some(k => k.startsWith('/products/orchard/connectors/category/')));
  for (const p of ['/legal/orchard-terms/', '/legal/orchard-privacy/', '/legal/subprocessors/']) assert.match(d.get(p) ?? '', /^\d{4}-\d{2}-\d{2}T/, p);
});

test('wrapping keeps the inner serializer\'s lastmod and drops what it drops', () => {
  const wrap = withOrchardLastmod(item => (item.url.endsWith('/hidden/') ? undefined : item.url.includes('/blog/') ? { ...item, lastmod: '2020-01-01T00:00:00.000Z' } : item));
  assert.equal(wrap({ url: 'https://query.farm/hidden/' }), undefined);
  assert.equal(wrap({ url: 'https://query.farm/blog/x/' }).lastmod, '2020-01-01T00:00:00.000Z');
  assert.ok(wrap({ url: 'https://query.farm/products/orchard/' }).lastmod);
  assert.equal(wrap({ url: 'https://query.farm/consulting/' }).lastmod, undefined);
});
