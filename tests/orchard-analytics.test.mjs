import test from 'node:test';
import assert from 'node:assert/strict';
import { installOrchardTracking, reportDemo } from '../src/lib/orchard/analytics.ts';

function client(storage = new Map()) {
  const events = [];
  return {
    events,
    location: { hostname: 'query.farm' },
    sessionStorage: { getItem: k => storage.get(k), setItem: (k, v) => storage.set(k, v) },
    gtag: (type, name, params) => events.push({ type, name, params }),
  };
}

const demo = { worker: 'calendar', placement: 'connector_page', surface: 'demo' };

test('only live success activates once across retries, shell launches and page loads', () => {
  const storage = new Map();
  const first = client(storage);
  for (const outcome of ['fallback', 'error', 'ok', 'ok']) reportDemo(demo, outcome, 12.6, first);
  assert.deepEqual(first.events.map(e => e.name), [
    'orchard_wasm_run', 'orchard_wasm_run', 'orchard_wasm_run', 'orchard_first_query', 'orchard_wasm_run',
  ]);
  assert.deepEqual(first.events[2].params, { ...demo, outcome: 'ok', ms: 13, transport_type: 'beacon' });
  const next = client(storage);
  reportDemo({ ...demo, surface: 'shell' }, 'ok', 2, next);
  assert.deepEqual(next.events.map(e => e.name), ['orchard_wasm_run']);
  assert.equal(next.events[0].params.surface, 'shell');
});

test('blocked storage, missing tags and development hosts are safe', () => {
  const c = client();
  Object.defineProperty(c, 'sessionStorage', { get() { throw Error('disabled'); } });
  c.location.hostname = 'localhost';
  reportDemo(demo, 'ok', 10, c);
  c.location.hostname = 'query.farm';
  const tag = c.gtag;
  c.gtag = undefined;
  reportDemo(demo, 'ok', 10, c);
  c.gtag = tag;
  reportDemo(demo, 'ok', 10, c);
  reportDemo(demo, 'ok', 10, c);
  assert.deepEqual(c.events.map(e => e.name), ['orchard_wasm_run', 'orchard_first_query', 'orchard_wasm_run']);
});

test('copy completion is attributed once without sending SQL or DOM contents', t => {
  const c = client();
  globalThis.window = c;
  t.after(() => { delete globalThis.window; });
  const root = new EventTarget();
  root.querySelectorAll = () => [];
  root.querySelector = () => ({ dataset: { orchardWorker: 'calendar' } });
  root.ownerDocument = root;
  root.closest = () => null;
  root.matches = selector => selector === '.vcopy';
  root.dataset = { sql: 'private text' };
  installOrchardTracking(root);
  installOrchardTracking(root);
  root.dispatchEvent(new Event('click'));
  assert.equal(c.events.length, 0);
  root.dispatchEvent(new Event('sql-copied'));
  assert.deepEqual(c.events, [{ type: 'event', name: 'orchard_sql_copy', params: {
    worker: 'calendar', snippet: 'catalog', placement: 'catalog', transport_type: 'beacon',
  } }]);
});

test('Run button reports each attempt once, including fallback and retry', async t => {
  const { wireWasmRuns } = await import('../src/scripts/orchard-wasm-run.ts');
  const c = client();
  globalThis.window = c;
  t.after(() => { delete globalThis.window; });
  const handlers = [];
  const button = { addEventListener: (type, handler) => handlers.push(handler) };
  const block = {
    dataset: { statements: '["SELECT 1"]', worker: demo.worker, placement: demo.placement },
    querySelector: selector => selector === '.wr-btn' ? button : {},
  };
  const root = { querySelectorAll: () => [block] };
  let attempts = 0;
  const run = async () => {
    if (++attempts === 1) throw Error('private data');
    return { columns: ['x'], rows: [['1']], numeric: [true], ms: 12 };
  };
  wireWasmRuns(root, run);
  wireWasmRuns(root, run);
  assert.equal(handlers.length, 1);
  for (let i = 0; i < 3; i++) await handlers[0]();
  assert.deepEqual(c.events.map(e => e.params.outcome ?? e.name), [
    'orchard_wasm_start', 'fallback', 'orchard_wasm_start', 'ok', 'orchard_first_query', 'orchard_wasm_start', 'ok',
  ]);
  assert.doesNotMatch(JSON.stringify(c.events), /private data|SELECT/);
});
