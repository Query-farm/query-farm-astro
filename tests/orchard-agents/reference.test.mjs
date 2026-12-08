import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { renderObjectReference, REFERENCE_BUDGET } from '../../src/lib/orchard/object-reference.ts';

const doc = (declaration, overrides = {}) => ({
  connector: 'demo', connectorName: 'Demo', catalog: 'demo', repository: 'https://github.com/Query-farm/vgi-demo', generatedAt: '2026-12-08',
  runtime: { engineVersion: '2.0.1', protocolVersion: '3.4' }, release: { tag: 'v1.0.0' },
  object: { qualifiedName: 'demo.main.thing', kind: 'table_function', description: 'Does a thing.', declaration },
  links: { json: 'https://query.farm/products/orchard/api/v1/connectors/demo/objects/x.json', connector: 'https://query.farm/c.json',
    connectorMarkdown: 'https://query.farm/products/orchard/connectors/demo/index.md', markdown: 'https://query.farm/products/orchard/connectors/demo/objects/x.md' },
  interpretation: '', ...overrides,
});
const arg = (name, extra = {}) => ({ name, type: 'VARCHAR', description: `${name} description.`, default: null, named: false, position: 0,
  is_const: false, is_named: false, is_positional: true, is_varargs: false, is_table_input: false, is_any_type: false, choices: null, value_range: null, pattern: null, ...extra });
const fn = (extra = {}) => ({ name: 'thing', kind: 'table', comment: 'Does a thing.', tags: {}, return_type: null, return_type_source: 'declared',
  declared_return_type: null, parameter_types: [], stability: null, arguments: [], examples: [], result_columns: [], ...extra });
const named = (name, extra = {}) => arg(name, { named: true, is_named: true, is_positional: false, position: null, ...extra });

test('defaults keep omitted, declared-null and explicit values distinct', () => {
  const withoutDefault = named('opaque'); delete withoutDefault.default;
  const { main } = renderObjectReference(doc({ overloads: [fn({ arguments: [arg('required'), named('nullable'), named('limit', { type: 'BIGINT', default: '7' }), withoutDefault] })] }));
  assert.match(main, /^ {2}required VARCHAR,$/m, 'a positional null default is not presented as a value');
  assert.match(main, /nullable := VARCHAR, {2}-- default NULL \(declared\)/);
  assert.match(main, /limit := BIGINT, {2}-- default 7/);
  assert.match(main, /opaque := VARCHAR {2}-- default not declared/);
  assert.match(main, /Positional parameters whose declaration records a null default are shown without one/);
});

test('overloads, constraints and flags survive; repeated facts render once', () => {
  const columns = [{ name: 'id', type: 'BIGINT', description: 'Row id.' }];
  const doc_md = '## thing\n\nDoes a thing.\n\nUse it carefully; values are UTC.';
  const { main, parts } = renderObjectReference(doc({ overloads: [
    fn({ arguments: [arg('a', { choices: ['x', "it's"] })], result_columns: columns, tags: { 'vgi.doc_md': doc_md, 'vgi.result_columns_schema': columns } }),
    fn({ arguments: [arg('a'), arg('b', { position: 1, type: 'BIGINT', is_varargs: true, value_range: '[0, 10]' })], result_columns: columns, tags: { 'vgi.doc_md': doc_md } }),
  ] }));
  assert.match(main, /## Overload 1 of 2/);
  assert.match(main, /## Overload 2 of 2/);
  assert.match(main, /choices 'x', 'it''s'/);
  assert.match(main, /positional #2; varargs; range `\[0, 10\]`/);
  assert.equal(main.match(/Does a thing\./g).length, 1, 'the summary paragraph of doc_md is not repeated');
  assert.equal(main.match(/values are UTC/g).length, 1, 'identical usage notes render once');
  assert.equal(main.match(/Row id\./g).length, 1, 'shared result columns render once');
  assert.match(parts.get('metadata'), /Identical to the declared result columns/);
});

test('semantic members add units and meanings to the column they describe', () => {
  const tags = { 'vgi.semantic_members': [
    { member_id: 'time_key', column: 'time', kind: 'identifier', description: 'Row key.' },
    { member_id: 'time', column: 'time', description: 'UTC start instant.' },
    { member_id: 'temp', column: 'temp', description: 'Air temperature.', unit_parameter: { argument: 'temperature_unit', values: { celsius: 'Cel', fahrenheit: '[degF]' } } },
    { member_id: 'hours', column: 'hours', description: 'Wet hours.', unit: 'h' },
    { member_id: 'gust', column: 'gust', description: 'Strongest gust.' },
  ] };
  const result_columns = [{ name: 'time', type: 'TIMESTAMP WITH TIME ZONE', description: 'Interval start.' },
    ...['temp', 'hours', 'gust', 'other'].map(name => ({ name, type: 'DOUBLE', description: 'Provider variable.' }))];
  const { main } = renderObjectReference(doc({ overloads: [fn({ tags, result_columns })] }));
  assert.match(main, /`time` TIMESTAMP WITH TIME ZONE — Interval start\. UTC start instant\./, 'the column-named member wins over a row key');
  assert.match(main, /`temp` DOUBLE — \(\*\) Air temperature\. Unit set by `temperature_unit`: 'celsius' → `Cel`, 'fahrenheit' → `\[degF\]`\./);
  assert.match(main, /`hours` DOUBLE — \(\*\) Wet hours\. Unit: `h`\./);
  assert.match(main, /`other` DOUBLE — \(\*\)$/m, "a column sharing the description points to the legend");
  assert.match(main, /Shared description: \(\*\) Provider variable\./);
});

test('oversized objects collapse into paginated parts without dropping any declaration', () => {
  const result_columns = Array.from({ length: 300 }, (_, i) => ({ name: `column_${i}`, type: i % 50 === 0 ? `STRUCT(${'f VARCHAR, '.repeat(30)}g INTEGER)` : 'VARCHAR',
    description: `Column ${i} carries a long description that explains the meaning of this value in detail for readers.` }));
  const examples = Array.from({ length: 40 }, (_, i) => `SELECT column_${i} FROM demo.main.thing('${'x'.repeat(200)}')`);
  const { main, parts } = renderObjectReference(doc({ overloads: [fn({ arguments: [arg('a')], result_columns, examples })] }));
  assert.ok(main.length <= REFERENCE_BUDGET, `${main.length}`);
  assert.match(main, /300 columns, in output order: `column_0` STRUCT\(…\), `column_1` VARCHAR/);
  assert.match(main, /Nested types are abbreviated here/);
  const columnPages = [...parts.keys()].filter(k => k.startsWith('columns'));
  assert.ok(columnPages.length > 2, 'columns are split across pages');
  for (const [name, page] of parts) assert.ok(page.length <= REFERENCE_BUDGET + 700, `${name}: ${page.length}`);
  const all = [...parts.values()].join('\n');
  for (const c of result_columns) assert.equal(all.split(`\`${c.name}\` ${c.type} — ${c.description}`).length - 1, 1, `${c.name} exactly once`);
  for (const sql of examples) assert.ok(parts.get('examples').includes(sql) || parts.get('examples-2')?.includes(sql) || all.includes(sql), 'every example');
  assert.match(parts.get('columns'), /\[next page\]\(https:\/\/query\.farm\/products\/orchard\/connectors\/demo\/objects\/x\/columns-2\.md\)/);
  assert.match(parts.get('columns-2'), /\[previous page\]\(https:\/\/query\.farm\/products\/orchard\/connectors\/demo\/objects\/x\/columns\.md\)/);
});

test('tables, settings, COPY formats and empty declarations render', () => {
  const view = { table: { name: 't', kind: 'view', comment: 'A view.', tags: { vgi_required_filters: [[['bbox', 'xmin']], [['a'], ['b']]] },
    columns: [{ name: 'id', type: 'BIGINT', nullable: false, comment: 'Key.' }], constraints: ['PRIMARY KEY (id)'] } };
  const table = renderObjectReference(doc(view, { object: { qualifiedName: 'demo.main.t', kind: 'view', description: 'A view.', declaration: view } })).main;
  assert.match(table, /View: `SELECT … FROM demo\.main\.t`/);
  assert.match(table, /- `bbox\.xmin`\n- `a` or `b`/);
  assert.match(table, /`id` BIGINT NOT NULL — Key\./);
  assert.match(table, /Constraints: `PRIMARY KEY \(id\)`/);
  assert.match(renderObjectReference(doc({ setting: { name: 'mode', type: 'VARCHAR', description: 'Mode.', value: 'fast' } })).main, /Value at harvest: `"fast"`/);
  const copy = renderObjectReference(doc({ copyFormat: { name: 'pm', format: 'demo.pm', reads: true, writes: false, options: [{ name: 'zoom', type: 'INTEGER', description: 'Zoom.' }], examples: [] } })).main;
  assert.match(copy, /COPY … FROM '…' \(FORMAT demo\.pm\)/);
  assert.match(copy, /`zoom` INTEGER — Zoom\./);
  assert.match(renderObjectReference(doc({})).main, /# Demo: demo\.main\.thing/);
});

test('Open-Meteo forecast_daily keeps units, UTC and provider-day semantics within budget', () => {
  const worker = JSON.parse(readFileSync('src/data/vgi-workers/catalog/vgi-open-meteo.json', 'utf8'));
  const f = worker.schemas[0].functions.find(f => f.name === 'forecast_daily');
  const { main, parts } = renderObjectReference(doc({ overloads: [f] }, { connectorName: 'Open-Meteo',
    object: { qualifiedName: 'open_meteo.main.forecast_daily', kind: 'table_function', description: f.comment, declaration: { overloads: [f] } } }));
  assert.ok(main.length < 12_000, `${main.length}`);
  for (const fact of ['forecast_days := BIGINT,  -- default 7', 'timezone := VARCHAR,  -- default "auto"', "choices 'celsius', 'fahrenheit'",
    "'mm' → `cm`", 'Unit: `MJ/m2`', 'fixed UTC offset', 'not adjusted for DST', 'Not a model run time', 'every timestamp is emitted in UTC'])
    assert.ok(main.includes(fact), fact);
  for (const key of ['open_meteo.temporal', 'open_meteo.provenance', 'vgi.semantic_relationships']) assert.ok(main.includes(key) && [...parts.values()].some(p => p.includes(key)), key);
  assert.equal(main.match(/Open-Meteo variable; unit per \*_unit args\./g).length, 1, 'the shared column description is stated once');
});
