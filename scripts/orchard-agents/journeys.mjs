// Deterministic navigation checks; this is not a model or task-success benchmark.
import assert from 'node:assert/strict';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { createResourceReader } from './resources.mjs';
const tasks = JSON.parse(await readFile('evals/orchard/tasks.json', 'utf8'));
const results = [];
for (const task of tasks) {
  const trace = [];
  const fetch = createResourceReader({ directory: 'dist', trace });
  const read = async url => {
    let response = await fetch(url);
    const first = response;
    let content = response.content;
    while (response.nextOffset !== null && response.nextOffset !== undefined) {
      response = await fetch(url, response.nextOffset);
      assert.equal(response.status, 200, url);
      content += response.content;
    }
    return { ...first, content, nextOffset: null };
  };
  assert.equal((await read('https://query.farm/products/orchard/llms.txt')).status, 200);
  const response = await read(`https://query.farm/products/orchard/api/v1/search.json?${new URLSearchParams({ q: task.journey.query })}`);
  assert.equal(response.status, 200);
  assert.equal(response.nextOffset, null);
  const found = JSON.parse(response.content).results.find(r => r.connector === task.expected.connector);
  assert.ok(found, task.id);
  const metadata = await read(found.links.json);
  assert.equal(metadata.nextOffset, null);
  const connector = JSON.parse(metadata.content);
  assert.equal(connector.authentication.mode, task.expected.credentials);
  assert.equal(connector.deployment.queryFarm.available, task.expected.hosted);
  if (task.journey.objectQuery) {
    let match = connector.example?.objects.find(o => task.expected.objects.includes(o.name.split('.').at(-1)));
    if (!match) {
      const response = await read(`https://query.farm/products/orchard/api/v1/search.json?${new URLSearchParams({ q: task.journey.objectQuery, kind: 'object', connector: connector.slug })}`);
      match = JSON.parse(response.content).results.find(o => task.expected.objects.includes(o.title));
    }
    assert.ok(match, task.id);
    const exact = await read(match.links.json);
    assert.equal(exact.status, 200);
    assert.equal(exact.nextOffset, null);
    assert.ok(JSON.parse(exact.content).object.declaration);
  }
  assert.ok(trace.length <= 5, `${task.id}: discovery exceeded five requests`);
  results.push({ task: task.id, passed: true, fetches: trace.length,
    deliveredBytes: trace.reduce((n, r) => n + r.deliveredBytes, 0), trace });
}
const report = { kind: 'deterministic_document_journeys', measuredAt: new Date().toISOString(),
  scope: 'Fixed navigation paths and expected metadata. No model was asked to solve these tasks and no worker was executed.', results };
await mkdir('.cache/orchard-agents', { recursive: true });
await writeFile('.cache/orchard-agents/journeys.json', JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify({ passed: results.length, total: tasks.length, maxFetches: Math.max(...results.map(r => r.fetches)),
  maxDeliveredBytes: Math.max(...results.map(r => r.deliveredBytes)), report: '.cache/orchard-agents/journeys.json' }));
