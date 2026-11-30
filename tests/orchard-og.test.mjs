import assert from 'node:assert/strict';
import test from 'node:test';

import { categoryPicks } from '../src/lib/orchard/og.ts';
import { categoryOgImageAlt } from '../src/lib/og-image-alts.ts';
import { categories } from '../src/data/vgi-workers/taxonomy.mjs';

const members = id => categories.find(c => c.id === id).members;
// The head of RECOGNISABLE_CONNECTORS (landing-data.ts), which imports the whole catalog.
const RECOGNISABLE = ['yfinance', 'kalshi', 'polymarket', 'fred', 'etf-ishares', 'nba', 'f1', 'mlb', 'nfl', 'soccer', 'sigma', 'yara', 'cve', 'evtx'];

test('category cards name the best-known connectors in the category', () => {
  assert.deepEqual(categoryPicks('finance', members('finance'), RECOGNISABLE), ['yfinance', 'kalshi', 'polymarket', 'etf-ishares']);
  assert.deepEqual(categoryPicks('sports', members('sports'), RECOGNISABLE), ['nba', 'f1', 'mlb', 'nfl']);
  assert.deepEqual(categoryPicks('security', members('security'), RECOGNISABLE), ['sigma', 'yara', 'cve', 'evtx']);
  // Curated leads for categories the landing page's picks don't cover.
  assert.deepEqual(categoryPicks('formats', members('formats'), RECOGNISABLE), ['x12', 'ical', 'bson', 'cbor']);
  // Otherwise the taxonomy's own order, and only listed members.
  assert.deepEqual(categoryPicks('civic', ['un', 'cars'], RECOGNISABLE), ['un', 'cars']);
});

test('category card alt text names the category and its connectors, never a count', () => {
  const alt = categoryOgImageAlt('Markets & finance', ['Yahoo Finance', 'Kalshi', 'Polymarket', 'iShares ETFs']);
  assert.equal(alt, 'Markets & finance connectors card for Orchard: Yahoo Finance, Kalshi, Polymarket, iShares ETFs');
  assert.doesNotMatch(alt, /\d+\s+connectors/);
});
