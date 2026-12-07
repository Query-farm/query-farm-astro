import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'vite';

test('SpecStream installation and agent guides carry per-attachment credentials', async () => {
  const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom' });
  try {
    const { workers, pinnedInstallMethods, leadExampleFor } = await vite.ssrLoadModule('/src/data/vgi-workers/index.ts');
    const { connectorExport, connectorMarkdown } = await vite.ssrLoadModule('/src/lib/orchard/agent-docs.ts');
    const worker = workers.find(w => w.slug === 'specstream');
    assert.ok(worker);
    assert.match(worker.release.tag, /^v\d+\.\d+\.\d+$/);
    assert.equal(worker.counts.table_functions, 4);
    assert.equal(worker.verification.location, `github-auto://Query-farm/vgi-specstream@${worker.release.tag}`);
    assert.equal(worker.attach_options.find(o => o.name === 'api_key').secret, true);
    for (const method of [...worker.installMethods, ...pinnedInstallMethods(worker)]) {
      assert.match(method.steps.map(s => s.code).join('\n'), /API_KEY 'your-specstream-api-key'/);
    }
    const exported = connectorExport(worker);
    assert.equal(exported.authentication.mode, 'required');
    assert.match(exported.authentication.guidance, /omit API_KEY/);
    assert.match(exported.authentication.guidance, /SECRET_NAME/);
    assert.match(connectorMarkdown(worker), /alternative to the API_KEY attach option/);
    assert.equal(leadExampleFor(worker).requiresCredentials, true);
    assert.equal(exported.example.evidence.status, 'not_captured');
  } finally {
    await vite.close();
  }
});
