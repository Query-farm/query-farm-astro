import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'vite';

test('PDF Catalog uses the verified local sample and exposes record discovery', async () => {
  const vite = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom' });
  try {
    const { workers } = await vite.ssrLoadModule('/src/data/vgi-workers/index.ts');
    const { connectorExport } = await vite.ssrLoadModule('/src/lib/orchard/agent-docs.ts');
    const worker = workers.find(w => w.slug === 'pdf-catalog');
    assert.equal(worker.name, 'PDF Catalog');
    assert.equal(worker.verification.status, 'passed');
    assert.ok(worker.verification.passed > 0);
    assert.equal(worker.verification.passed, worker.verification.total);
    assert.match(worker.attachSql, /ATTACH 'pdf_catalog' AS pdf_catalog/);
    assert.ok(worker.attachSql.includes(worker.verification.location));
    assert.ok(worker.verification.location.includes(worker.release.tag));
    assert.match(worker.verification.location, /uvx --python 3\.14 .* vgi-pdf-catalog-worker$/);
    const main = worker.schemas.find(s => s.name === 'main');
    for (const name of ['record_types', 'record_fields', 'record_issues']) {
      assert.ok(main.tables.some(t => t.name === name));
    }
    assert.ok(main.functions.some(f => f.name === 'read_records'));
    const doc = connectorExport(worker);
    assert.equal(doc.deployment.publicDemo, null);
    assert.match(doc.example.sql, /FROM pdf_catalog\.main\.data/);
    assert.equal(doc.example.evidence.status, 'captured_result');
    assert.equal(doc.example.evidence.releaseTag, worker.release.tag);
    assert.deepEqual(doc.example.evidence.sample.rows.map(row => row.map(Number)), [[1, 100.25], [2, 127]]);
  } finally {
    await vite.close();
  }
});
