import assert from 'node:assert/strict';
import test from 'node:test';
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { ORCHARD_EVENTS } from '../src/lib/orchard/analytics.ts';

const inventoryPath = new URL('../scripts/vgi-workers/inventory.toml', import.meta.url);
const harvest = new URL('../scripts/vgi-workers/harvest.py', import.meta.url).pathname;
const inventory = readFileSync(inventoryPath, 'utf8');
const include = inventory.split(/^\[exclude\]/m)[0].split(/^\[include\]/m)[1];

test('every cloudflare URL in inventory.toml is a workers.dev https endpoint', () => {
  const urls = [...include.matchAll(/\bcloudflare\s*=\s*"([^"]+)"/g)].map(m => m[1]);
  assert.ok(urls.length >= 2, 'expected the Cloudflare-hosted workers to be marked');
  for (const u of urls) assert.match(u, /^https:\/\/[\w.-]+\.workers\.dev$/);
});

test('harvest.py facets stamps cloudflare/demo/slug from the inventory, without re-harvesting', () => {
  const dir = mkdtempSync(join(tmpdir(), 'orchard-facets-'));
  const out = join(dir, 'catalog.json');
  const inv = join(dir, 'inventory.toml');
  copyFileSync(inventoryPath, inv);
  writeFileSync(out, JSON.stringify({ generated_at: '', workers: [
    { repo: 'vgi-earthquakes', slug: 'earthquakes', run: { location_example: 'https://old.example' } },
    { repo: 'vgi-overture-maps-typescript', slug: 'overture-maps-typescript' },
    { repo: 'vgi-color', slug: 'color', cloudflare: 'https://stale.example' },
  ] }));
  execFileSync('python3', [harvest, 'facets', '--inventory', inv, '--out', out], { stdio: 'pipe' });
  const [eq, ov, color] = JSON.parse(readFileSync(out, 'utf8')).workers;
  assert.equal(eq.cloudflare, 'https://vgi-earthquakes.rusty-bb6.workers.dev');
  assert.equal(eq.demo, true);
  assert.equal(eq.run.location_example, 'https://vgi-earthquakes.rusty-bb6.workers.dev', 'hosted LOCATION follows the inventory');
  assert.equal(ov.slug, 'overture-maps');
  assert.equal(color.cloudflare, null);
  assert.equal(color.demo, false);
});

test('the WASM run event is declared', () => {
  assert.ok(ORCHARD_EVENTS.orchard_wasm_run);
  assert.match(ORCHARD_EVENTS.orchard_cta_click, /try_wasm/);
});
