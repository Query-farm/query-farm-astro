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
    assert.match(worker.attachSql, /ATTACH 'pdf_extractor' AS flights \([^;]*PDF_PATH 'january\.pdf'/);
    assert.match(worker.attachSql, /ATTACH 'pdf_extractor' AS safety \([^;]*PDF_PATH 'upsets\.pdf'/);
    assert.match(worker.attach_options.find(o => o.name === 'pdf_path').description, /folder of PDFs/);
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
    for (const name of ['documents', 'table_index', 'record_types', 'record_fields', 'record_issues']) {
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
  assert.match(tutorial.native.attach, /ATTACH 'pdf_extractor' AS flight_report \([^;]*PDF_PATH 'january\.pdf'/);
  assert.match(tutorial.native.december, /ATTACH 'pdf_extractor' AS prior_report \([^;]*PDF_PATH 'december\.pdf'/);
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

test('the folder example uses the public release and preserves the verified DOT totals and captions', () => {
  const folder = JSON.parse(readFileSync('src/data/pdf-folder.generated.json', 'utf8'));
  const media = 'public/media/posts/duckdb-pdf-records/folder/';
  assert.deepEqual(folder.rows.map(r => [r.filename, r._page, r.airlines, +r.scheduled, +r.cancelled, r.pct]), [
    ['december-2024.pdf', 29, 15, 590581, 4151, 0.7],
    ['january-2025.pdf', 27, 14, 539747, 16312, 3.02],
  ]);
  const { release } = JSON.parse(readFileSync('src/data/vgi-workers/catalog/vgi-pdf-extractor.json', 'utf8'));
  const location = "LOCATION 'github-auto://Query-farm/vgi-pdf-extractor@" + release.tag + "'";
  assert.ok(folder.setup.includes(location));
  assert.ok(folder.single.includes(location));
  assert.match(folder.setup, /ATTACH 'pdf_extractor' AS flights \([^;]*PDF_PATH '\.\/reports'/);
  assert.match(folder.single, /ATTACH 'pdf_extractor' AS jan \([^;]*PDF_PATH 'reports\/january-2025\.pdf'/);
  assert.match(folder.setup, /SELECT filename, page_count FROM flights\.documents ORDER BY filename/);
  assert.deepEqual(folder.documents, [
    { filename: 'december-2024.pdf', page_count: 58 },
    { filename: 'january-2025.pdf', page_count: 55 },
  ]);
  assert.match(folder.showTables, /SHOW TABLES FROM flights\.tables/);
  assert.match(folder.rates, /FROM flights\.tables\.flight_cancellations_by_reporting_operating_carrier/);
  assert.deepEqual(folder.checks.map(c => [c.filename, c.page, c.total_status, c.checked_columns]),
    folder.rows.map(r => [r.filename, r._page, 'matched', 'flight_operations_scheduled, flight_operations_cancelled']));
  const captions = readFileSync(media + 'pdf-extractor.vtt', 'utf8').split('\n')
    .filter(line => line && line !== 'WEBVTT' && !line.includes('-->'));
  const script = folder.transcript.join(' ');
  assert.equal(captions.join(' '), script);
  assert.match(script, /December 2024/);
  assert.match(script, /January 2025/);
  assert.doesNotMatch(script, /\b(?:January\b(?! 2025)|December\b(?! 2024))/i);
  assert.match(folder.rates, /GROUP BY filename, _page/);
  assert.ok(folder.duration > 0);
  for (const article of ['blog/duckdb-pdf-records', 'tutorials/duckdb-query-pdf-tables']) {
    const mdx = readFileSync('src/content/' + article + '.mdx', 'utf8');
    assert.match(mdx, /<PdfFolderVideo \/>/);
    assert.match(mdx, /<PdfFolderSetup \/>/);
  }
});
