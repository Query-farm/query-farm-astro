import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';

import { categoryDescription, clipWords, connectorDescription, connectorOgImageAlt, connectorTitle, DESCRIPTION_MAX, TITLE_HEAD_MAX } from '../src/lib/orchard/seo.ts';
import { categories } from '../src/data/vgi-workers/taxonomy.mjs';

const SUFFIX = ' | Query.Farm';
const COUNT = /\d+\+?\s+(?:DuckDB\s+)?connectors/i;

test('a subtitle that repeats the name is not shown twice', () => {
  assert.equal(connectorTitle({ name: 'Yahoo Finance', displayTitle: 'Yahoo Finance', blurb: '' }), 'Yahoo Finance connector for DuckDB');
  assert.equal(connectorTitle({ name: 'Overture Maps', displayTitle: 'Overture maps.', blurb: '' }), 'Overture Maps connector for DuckDB');
  assert.equal(connectorTitle({ name: 'Grafana', displayTitle: 'VGI Grafana Worker', blurb: '' }), 'Grafana connector for DuckDB');
  assert.equal(connectorTitle({ name: 'Google', displayTitle: 'Google APIs', blurb: '' }), 'Google APIs connector for DuckDB');
  assert.equal(connectorTitle({ name: 'Azure Directory', displayTitle: 'Microsoft Entra Directory', blurb: '' }), 'Azure Directory — Microsoft Entra Directory');
});

test('connector titles fit with the site suffix', () => {
  const t = connectorTitle({ name: 'Azure Log Analytics', displayTitle: 'Azure Monitor Log Analytics and KQL passthrough for workspaces', blurb: '' });
  assert.ok(t.length <= TITLE_HEAD_MAX, t);
  assert.ok((t + SUFFIX).length <= 65);
  assert.doesNotMatch(t, /\s(?:and|for|—)$/);
});

test('clipWords never leaves a parenthesis open', () => {
  assert.equal(clipWords('Frameworks (Airbyte, Singer, dlt, Steampipe)', 30), 'Frameworks');
});

test('short descriptions are padded and long ones never exceed the max', () => {
  const short = connectorDescription({ name: 'X', displayTitle: 'X', blurb: 'Entra ID users and groups' });
  assert.ok(short.length >= 70 && short.length <= DESCRIPTION_MAX, short);
  const long = connectorDescription({ name: 'X', displayTitle: 'X', blurb: 'word '.repeat(60) });
  assert.ok(long.length <= DESCRIPTION_MAX, String(long.length));
});

test('every catalog connector gets bounded, count-free metadata', () => {
  const { workers } = JSON.parse(readFileSync(new URL('../src/data/vgi-workers/catalog.generated.json', import.meta.url), 'utf8'));
  for (const w of workers) {
    const like = {
      name: w.slug.replace(/-/g, ' '),
      displayTitle: w.title || w.tagline || w.repo,
      blurb: w.subtitle || w.summary || w.repo,
      subtitle: w.subtitle,
      primaryCategory: { name: 'Category' },
    };
    const title = connectorTitle(like);
    const description = connectorDescription(like);
    assert.ok((title + SUFFIX).length <= 65, `${w.slug}: ${title}`);
    assert.ok(description.length >= 70 && description.length <= DESCRIPTION_MAX, `${w.slug}: ${description.length}`);
    assert.doesNotMatch(title + description, COUNT, w.slug);
    assert.notEqual(connectorOgImageAlt(like), title);
  }
});

test('category descriptions are bounded and count-free', () => {
  for (const c of categories.filter(c => c.icon)) {
    const d = categoryDescription(c);
    assert.ok(d.length >= 70 && d.length <= DESCRIPTION_MAX, `${c.id}: ${d.length}`);
    assert.doesNotMatch(d, COUNT, c.id);
  }
});
