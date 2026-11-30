import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';

import { isLiveConnector, outcomeHeadline, LIVE_OVERRIDES } from '../src/lib/orchard/outcome.ts';
import { categoriesFor } from '../src/data/vgi-workers/taxonomy.mjs';

const { workers } = JSON.parse(readFileSync(new URL('../src/data/vgi-workers/catalog.generated.json', import.meta.url), 'utf8'));
const input = slug => {
  const w = workers.find(x => x.slug === slug);
  assert.ok(w, `${slug} is in the catalog`);
  return {
    slug,
    name: slug,
    categoryIds: categoriesFor(slug).map(c => c.id),
    secretTypes: (w.secret_types ?? []).map(s => s.name),
    cloudflare: w.cloudflare ?? null,
  };
};

test('connectors that fetch from a service are live', () => {
  for (const slug of ['yfinance', 'open-meteo', 'github', 'earthquakes', 'stripe', 'nba', 'llm', 'cve']) {
    assert.equal(isLiveConnector(input(slug)), true, slug);
  }
});

test('connectors that compute locally are not live', () => {
  for (const slug of ['color', 'conform', 'geocode', 'tika', 'cbor', 'statsmodels', 'quant', 'trading-calendar', 'elements']) {
    assert.equal(isLiveConnector(input(slug)), false, slug);
  }
});

test('headline wording', () => {
  assert.equal(outcomeHeadline({ ...input('yfinance'), name: 'Yahoo Finance' }), 'Query Yahoo Finance from DuckDB — live');
  assert.equal(outcomeHeadline({ ...input('tika'), name: 'Apache Tika' }), 'Use Apache Tika in DuckDB SQL');
});

test('every override names a catalog connector and gives a reason', () => {
  const slugs = new Set(workers.map(w => w.slug));
  for (const [slug, o] of Object.entries(LIVE_OVERRIDES)) {
    assert.ok(slugs.has(slug), `${slug} is in the catalog`);
    assert.ok(o.why.length > 5, slug);
  }
});
