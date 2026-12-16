import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { Resvg } from '@resvg/resvg-js';
import { drawTutorial } from '../src/lib/orchard/tutorial-art.ts';

const dir = new URL('../src/data/tutorials/', import.meta.url);
const demos = readdirSync(dir)
  .filter((name) => name.endsWith('.json'))
  .map((name) => JSON.parse(readFileSync(new URL(name, dir), 'utf8')))
  .filter((demo) => demo.batch === 'orchard');

test('every Orchard tutorial has a unique, labelled, renderable SVG', () => {
  const drawings = new Set();
  assert.ok(demos.length);
  for (const demo of demos) {
    const { drawing, alt } = drawTutorial(demo);
    assert.ok(alt.trim(), demo.slug);
    assert.ok(!drawings.has(drawing), demo.slug);
    drawings.add(drawing);
    assert.doesNotMatch(drawing, /NaN|Infinity|undefined|<script|<foreignObject/, demo.slug);
    const svg = new Resvg(
      `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="180" font-family="Noto Sans">${drawing}</svg>`,
      { font: { loadSystemFonts: false, fontDirs: ['scripts/og-images/fonts'] } },
    );
    const { x, y, width, height } = svg.getBBox();
    assert.ok(x >= 0 && y >= 0 && x + width <= 360 && y + height <= 180, demo.slug);
  }
});

test('the figure follows saved forecast values, including subzero temperatures', () => {
  const forecast = structuredClone(demos.find((d) => d.slug === 'duckdb-berlin-temperature-range'));
  forecast.sampleTables[0].rows[0][2] = -5.8;
  const { drawing, alt } = drawTutorial(forecast);
  assert.ok(drawing.includes('-5.8°'));
  assert.ok(alt.includes('-5.8'));
});

test('connector strings are escaped before embedding SVG in the article', () => {
  const bls = structuredClone(demos.find((d) => d.slug === 'duckdb-bls-survey-search'));
  bls.examples[0].expectedRows[0][0] = '<b>A&B</b>';
  assert.match(drawTutorial(bls).drawing, /&lt;b&gt;A&amp;B&lt;\/b&gt;/);
});

test('every Orchard tutorial has a related lesson and a way in from its reading path', async () => {
  const { nextOrchardTutorial } = await import('../src/data/orchard-reading-paths.ts');
  const slugs = new Set(demos.map(d => d.slug));
  assert.deepEqual(new Set(nextOrchardTutorial.keys()), slugs);
  assert.deepEqual(new Set(nextOrchardTutorial.values()), slugs);
  for (const [current, next] of nextOrchardTutorial) assert.notEqual(current, next);
});
