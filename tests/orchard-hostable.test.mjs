import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';

import { CONSOLE_NEW_URL, HOSTED_FROM_MONTHLY_USD, HOSTED_MONTHLY_MINIMUM_USD, consoleNewHref, hostedWorker } from '../src/lib/orchard/hostable.ts';

const exported = JSON.parse(readFileSync(new URL('../src/data/vgi-workers/orchard-hostable.json', import.meta.url), 'utf8'));
const directory = JSON.parse(readFileSync(new URL('../src/data/vgi-workers/catalog.generated.json', import.meta.url), 'utf8')).workers;
const directoryRepos = new Set(directory.map(w => w.repo));

test('the hostable export comes from a committed Provisioner and has prices', () => {
  assert.match(exported.generated_from, /^[0-9a-f]{40}$/, 'regenerate from a clean, committed Provisioner checkout');
  assert.ok(HOSTED_FROM_MONTHLY_USD > 0 && HOSTED_FROM_MONTHLY_USD < HOSTED_MONTHLY_MINIMUM_USD);
  for (const [repo, w] of Object.entries(exported.workers)) {
    assert.match(repo, /^vgi-/);
    assert.ok(w.key && w.title && /^v\d/.test(w.tag), repo);
    assert.ok(Number.isInteger(w.license_fee_cents) && w.license_fee_cents >= 0, repo);
  }
});

test('every hostable worker is in the directory (a repo rename would silently drop its hosted box)', () => {
  const missing = Object.keys(exported.workers).filter(r => !directoryRepos.has(r));
  assert.deepEqual(missing, []);
});

test('the Console link uses the catalog key, not the site slug', () => {
  const h = hostedWorker('vgi-calendar');
  assert.ok(h);
  assert.equal(consoleNewHref(h), `${CONSOLE_NEW_URL}?worker=${encodeURIComponent(h.key)}`);
  assert.equal(CONSOLE_NEW_URL, 'https://auth.queryfarm.cloud/console/new');
  assert.equal(hostedWorker('vgi-not-a-worker'), undefined);
});
