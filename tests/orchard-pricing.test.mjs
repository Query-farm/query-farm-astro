import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';

import { FLY_MARKUP, FLY_PRICES_AS_OF, SIZES, busyMonthlyUsd, monthlyUsd } from '../src/lib/orchard/pricing.ts';

const exported = JSON.parse(readFileSync(new URL('../src/data/vgi-workers/orchard-hostable.json', import.meta.url), 'utf8'));

test('the page prices with the price list and markup the Provisioner exported', () => {
  assert.equal(FLY_PRICES_AS_OF, exported.price_list, 'copy the new Fly price list from the Provisioner (fly-prices.json) into pricing.ts');
  assert.equal(FLY_MARKUP, exported.markup);
});

test('the smallest configuration costs what the Provisioner says it does', () => {
  const m = /^(shared-cpu|performance)-(\d+)x\/(\d+)MB in (\w+)$/.exec(exported.from_config);
  assert.ok(m, exported.from_config);
  const cfg = { cpuKind: m[1] === 'shared-cpu' ? 'shared' : 'performance', cpus: Number(m[2]), memoryMb: Number(m[3]) };
  assert.equal(monthlyUsd(cfg, m[4]), exported.from_monthly_usd);
});

test('the presets are the Console sizes, cheapest first', () => {
  assert.deepEqual(SIZES.map(s => s.id), ['small', 'medium', 'large', 'dedicated']);
  const prices = SIZES.map(s => monthlyUsd(s));
  assert.deepEqual([...prices].sort((a, b) => a - b), prices);
  assert.equal(monthlyUsd(SIZES[0]), 4.99);
  // Asleep most of the day costs far less than always on.
  assert.ok(busyMonthlyUsd(SIZES[0], 8) < monthlyUsd(SIZES[0]) / 2);
});
