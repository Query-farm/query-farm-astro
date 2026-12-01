import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createResourceReader } from '../../scripts/orchard-agents/resources.mjs';

test('both conditions share extraction and budgets, while baseline excludes new references', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'orchard-resource-test-'));
  try {
    await mkdir(join(directory, 'products/orchard'), { recursive: true });
    await writeFile(join(directory, 'products/orchard/index.html'), '<main><p>Example <a href="/products/orchard/other/">link</a></p><script>hidden()</script></main>');
    await writeFile(join(directory, 'products/orchard/llms.txt'), 'Agent discovery');
    const baselineTrace = [], agentTrace = [];
    const baseline = createResourceReader({ directory, condition: 'baseline', trace: baselineTrace });
    const agent = createResourceReader({ directory, trace: agentTrace });
    const a = await baseline('https://query.farm/products/orchard/');
    const b = await agent('https://query.farm/products/orchard/');
    assert.equal(a.content, b.content);
    assert.match(a.content, /\[link\]\(\/products\/orchard\/other\/\)/);
    assert.doesNotMatch(a.content, /hidden/);
    assert.equal((await baseline('https://query.farm/products/orchard/llms.txt')).status, 404);
    assert.equal((await agent('https://query.farm/products/orchard/llms.txt')).status, 200);
    const trace = [];
    const limited = createResourceReader({ directory, trace, maxRequests: 1 });
    assert.equal((await limited('https://example.com/')).status, 400);
    assert.equal((await limited('https://query.farm/products/orchard/')).status, 429);
    assert.equal(trace.length, 2, 'Rejected attempts also count in the report');
    const small = createResourceReader({ directory, maxBytes: 2 });
    assert.equal((await small('https://query.farm/products/orchard/')).status, 429);
  } finally { await rm(directory, { recursive: true, force: true }); }
});
