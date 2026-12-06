import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { workerRecordSchema } from '../../../src/data/vgi-workers/schema.ts';

const staged = JSON.parse(readFileSync(new URL('./catalog.local.json', import.meta.url), 'utf8'));
assert.equal(staged.status, 'local-preparation-only');
assert.equal(staged.workers.length, 4);
for (const raw of staged.workers) {
  const worker = workerRecordSchema.parse(raw);
  assert.equal(worker.verification?.verified, true);
  assert.equal(worker.lint?.score, 100);
  assert.equal(worker.release, null);
  assert.equal(worker.image, null);
  assert.equal(worker.cloudflare, null);
  assert.equal(worker.run?.method, 'local');
  console.log(`${worker.repo}: valid Orchard record, locally verified, unpublished`);
}
