import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'vite';

test('Attio installation discovers tables before running its relationship example', async () => {
  const vite = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom' });
  try {
    const { workers, attachSql, pinnedInstallMethods, leadExampleFor } = await vite.ssrLoadModule('/src/data/vgi-workers/index.ts');
    const { connectorExport, connectorMarkdown } = await vite.ssrLoadModule('/src/lib/orchard/agent-docs.ts');
    const worker = workers.find(w => w.slug === 'attio');
    assert.ok(worker, 'the released Attio connector is listed');
    assert.equal(worker.language, 'TypeScript');
    assert.equal(worker.verification.verified, true);
    assert.equal(worker.verification.environment.engine_version, 'v2.0.1');
    const methods = pinnedInstallMethods(worker);
    assert.ok(methods.some(m => m.id === 'github'));
    for (const method of methods) {
      assert.match(method.steps.map(s => s.code).join('\n'), /TOKEN '<Attio API token>'/,
        `${method.id}: SQL secrets created after attachment cannot discover workspace tables`);
    }
    assert.match(attachSql(worker, 'https://your-connector.example.com'), /TOKEN '<Attio API token>'/);
    const lead = leadExampleFor(worker);
    assert.match(lead.sql, /FROM attio\.objects\.people/);
    assert.match(lead.sql, /JOIN attio\.objects\.companies/);
    assert.equal(lead.requiresCredentials, true);
    const doc = connectorExport(worker);
    assert.equal(doc.authentication.mode, 'required');
    assert.match(doc.authentication.guidance, /TOKEN on ATTACH/);
    assert.match(connectorMarkdown(worker), /SQL secrets below are optional for parameterized functions/);
    assert.equal(doc.deployment.queryFarm.available, false);
    assert.equal(doc.deployment.publicDemo, null);
    assert.ok(worker.schemas.every(s => !['objects', 'lists'].includes(s.name) || s.tables.length === 0),
      'fixture-specific workspace fields are not published as a universal schema');
  } finally {
    await vite.close();
  }
});
