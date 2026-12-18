import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { createServer } from 'vite';

test('PDF Extractor uses the two verified aviation reports and exposes record discovery', async () => {
  const vite = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom' });
  try {
    const { workers, pinnedInstallMethods } = await vite.ssrLoadModule('/src/data/vgi-workers/index.ts');
    const { connectorExport } = await vite.ssrLoadModule('/src/lib/orchard/agent-docs.ts');
    const worker = workers.find(w => w.slug === 'pdf-extractor');
    assert.equal(worker.name, 'PDF Extractor');
    assert.equal(worker.catalog, 'pdf_extractor');
    assert.ok(!workers.some(w => w.slug === 'pdf-catalog'));
    assert.equal(worker.verification.status, 'passed');
    assert.ok(worker.verification.passed > 0);
    assert.equal(worker.verification.passed, worker.verification.total);
    assert.match(worker.attachSql, /ATTACH 'january.pdf' AS flights/);
    assert.match(worker.attachSql, /ATTACH 'upsets.pdf' AS safety/);
    assert.deepEqual(worker.installMethods.map(m => m.id), ['github']);
    const location = 'github-auto://Query-farm/vgi-pdf-extractor';
    const pinned = location + '@' + worker.release.tag;
    assert.equal(worker.verification.location, pinned);
    assert.equal(worker.attachSql.split("LOCATION '" + location + "'").length, 3);
    assert.equal(pinnedInstallMethods(worker)[0].steps[0].code.split("LOCATION '" + pinned + "'").length, 3);
    assert.doesNotMatch(worker.attachSql, /uvx|\.whl/);
    for (const platform of ['osx_arm64', 'linux_arm64', 'linux_amd64', 'windows_amd64']) {
      assert.equal(worker.release.assets.filter(asset => asset.platform === platform).length, 1);
    }
    const main = worker.schemas.find(s => s.name === 'main');
    for (const name of ['record_types', 'record_fields', 'record_issues']) {
      assert.ok(main.tables.some(t => t.name === name));
    }
    assert.ok(main.functions.some(f => f.name === 'read_records'));
    const doc = connectorExport(worker);
    assert.equal(doc.deployment.publicDemo, null);
    assert.ok(doc.deployment.selfHost.guidance.includes(location));
    assert.doesNotMatch(doc.deployment.selfHost.guidance, /uvx/);
    assert.match(doc.example.sql, /FROM flights\.document/);
    assert.match(doc.example.sql, /FROM safety\.document/);
    assert.equal(doc.example.evidence.status, 'captured_result');
    assert.equal(doc.example.evidence.releaseTag, worker.release.tag);
    assert.deepEqual(doc.example.evidence.sample.rows, [['DOT', 55, 84, 0], ['NASA', 137, 0, 0]]);
  } finally {
    await vite.close();
  }
});

test('the PDF walkthrough ships the SQL shown on both pages and the captured evidence', () => {
  const demo = JSON.parse(readFileSync('src/data/pdf-aviation.generated.json', 'utf8'));
  const dir = 'public/media/posts/duckdb-pdf-records/';
  const sql = readFileSync(dir + 'aviation.sql', 'utf8');
  const pin = "LOCATION 'github-auto://Query-farm/vgi-pdf-extractor@v" + demo.version + "'";
  assert.equal(sql.split(pin).length, 3);
  const tutorial = JSON.parse(readFileSync('src/data/tutorials/duckdb-query-pdf-tables.json', 'utf8'));
  assert.ok(tutorial.native.attach.includes(pin));
  assert.ok(tutorial.native.december.includes(pin));
  assert.ok(sql.endsWith([demo.setup, ...Object.values(demo.queries)].join('\n\n') + '\n'));
  assert.deepEqual(demo.results.check.rows, [[14, 539747, 16312]]);
  assert.deepEqual(demo.results.duplicates.rows, []);
  assert.deepEqual(demo.results.pairs.rows, [['2081933', 5, null], ['2081933', 15, '202401']]);
  assert.equal(demo.results.years.rows.reduce((n, [, count]) => n + count, 0), 50);
  for (const [key, image] of Object.entries(demo.images)) {
    const png = readFileSync(dir + key + '.png');
    assert.equal(png.readUInt32BE(16), image.width * 3);
    assert.equal(png.readUInt32BE(20), image.height * 3);
    assert.ok(image.marks.length);
    for (const mark of image.marks) {
      assert.ok(mark.x >= 0 && mark.y >= 0);
      assert.ok(mark.x + mark.w <= image.width && mark.y + mark.h <= image.height);
    }
  }
});
