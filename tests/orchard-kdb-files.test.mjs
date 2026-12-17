import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import test from 'node:test';
import { createServer } from 'vite';

test('the harvest uses a private fixture and selects native assets on the execution host', () => {
  // This worker ships on two different architectures. The machine that prepares
  // the plan need not have the architecture of the worker that executes it.
  execFileSync('python3', ['-c', `
import json, sys, tempfile, tomllib
from argparse import Namespace
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0, 'scripts/vgi-workers')
import harvest

repo = 'vgi-kdb-files'
inv = harvest.load_inventory(harvest.DEFAULT_INVENTORY)
rows = harvest.check_inventory(inv, [dict(name=repo, visibility='PUBLIC', latestRelease=True,
                                          primaryLanguage={'name': 'C++'})])['listable']
worker = json.loads((harvest.CATALOG_DIR / (repo + '.json')).read_text())
plan = harvest.build_plan_entry({**rows[0], 'release': worker['release']})
assert plan['catalog'] == 'kdb' and plan['method'] == 'binary'
assert plan['sample_database'] == 'sample://market'
paths = inv['include'][repo]['example_paths']
sql = "FROM kdb.main.kdb('sample://market', 'trade')"
assert harvest.public_examples([{'sql': sql}], paths) == [{'sql': "FROM kdb.main.kdb('/data/hdb', 'trade')"}]
assert harvest.public_examples("'sample://quotes'", paths) == "'/data/hdb/quotes'"
assert 'sample://' not in json.dumps(worker)
with tempfile.TemporaryDirectory() as temp:
    work = Path(temp)
    (work / 'github.json').write_text(json.dumps([{**rows[0], 'release': worker['release']}]))
    manifest = work / 'manifest.toml'
    harvest.phase_manifest(Namespace(work=temp, out=str(manifest), jar_dir=temp, timeout=60))
    settings = tomllib.loads(manifest.read_text())['worker'][0]
    assert settings['attach_options'] == {'database': 'sample://market'}

class Selected(Exception):
    pass
with tempfile.TemporaryDirectory() as temp, patch.object(harvest, '_download', side_effect=Selected) as fetch:
    for system, machine, target in [('Darwin', 'arm64', 'osx_arm64'), ('Linux', 'x86_64', 'linux_amd64')]:
        with patch('platform.system', return_value=system), patch('platform.machine', return_value=machine):
            try:
                harvest.obtain(plan, Path(temp), Path(temp))
            except Selected:
                assert fetch.call_args.args[0].endswith('-' + target + '.tar.gz')
            else:
                raise AssertionError('expected a binary release download')
  `]);
});

test('kdb+ files starts with a local HDB and discovers tables before running examples', async () => {
  const vite = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom' });
  try {
    const { workers, pinnedInstallMethods } = await vite.ssrLoadModule('/src/data/vgi-workers/index.ts');
    const { connectorExport } = await vite.ssrLoadModule('/src/lib/orchard/agent-docs.ts');
    const worker = workers.find(w => w.slug === 'kdb-files');
    assert.ok(worker);
    assert.equal(worker.language, 'C++');
    assert.equal(worker.catalog, 'kdb');
    assert.equal(worker.verification.status, 'passed');
    assert.equal(worker.verification.passed, worker.verification.total);
    assert.ok(worker.verification.passed > 0);
    assert.equal(worker.run.command, './vgi-kdb-files');
    assert.deepEqual(worker.installMethods.map(m => m.id), ['github']);
    assert.match(worker.attachSql, /LOCATION 'github-auto:\/\/Query-farm\/vgi-kdb-files'/);
    assert.equal(worker.license, 'Apache-2.0');
    assert.match(worker.attachSql, /DATABASE '\/data\/hdb'/);
    assert.match(worker.attachSql, /SHOW TABLES FROM kdb;/);
    assert.match(worker.attachSql, /Replace .* with your local database root/);
    assert.doesNotMatch(worker.attachSql, /MAX_THREADS|sample:|kdb\.main\.trade/i);
    assert.match(pinnedInstallMethods(worker)[0].steps[0].code, /DATABASE '\/data\/hdb'/);
    const tables = worker.schemas.flatMap(s => s.tables);
    assert.deepEqual(tables.map(t => t.name).sort(), ['quotes', 'trade']);
    assert.ok(tables.every(t => t.columns.length && t.columns.every(c => c.comment)));
    assert.equal(worker.example_queries.filter(q => !q.sql.includes('/data/hdb')).length, 4);
    assert.equal(worker.example_queries.filter(q => q.sql.includes('/data/hdb')).length, 2);
    assert.ok(worker.example_queries.some(q => q.sql.includes('JOIN kdb.main.quotes')));
    assert.ok(pinnedInstallMethods(worker)[0].steps[0].code.includes(worker.verification.location));
    assert.equal(worker.attach_options.find(o => o.name === 'database')?.required, false);
    const sigs = worker.schemas.flatMap(s => s.functions.map(f => f.arguments.filter(a => !a.named).map(a => a.name)));
    assert.deepEqual(sigs.sort((a, b) => a.length - b.length), [['path'], ['path', 'table_name']]);
    const format = worker.copyFormats.find(f => f.format === 'kdb.kdb');
    assert.ok(format?.writes && format.reads);
    assert.ok(format.options.some(o => o.name === 'partition_column'));
    assert.match(format.examples[0].sql, /FORMAT 'kdb\.kdb'/);
    assert.ok(format.examples.some(e => /COPY trades FROM/.test(e.sql)));
    assert.ok(format.examples.some(e => /COPY kdb\.main\.quotes TO/.test(e.sql)));
    const doc = connectorExport(worker);
    assert.equal(doc.license, 'Apache-2.0');
    assert.ok(format.examples.some(e => e.sql.includes("COPY trades FROM '/data/hdb'")));
    assert.doesNotMatch(JSON.stringify([doc, format, worker.installMethods, worker.example_queries]), /sample:\/\/|bundled market|read-only sample/i);
    assert.equal(doc.authentication.mode, 'none_declared');
    assert.equal(doc.deployment.queryFarm.available, false);
    assert.equal(doc.deployment.publicDemo, null);
    assert.match(doc.example.sql, /FROM kdb\.main\.trade /);
    assert.ok(doc.example.objects.some(o => o.name === 'kdb.main.trade' && o.kind === 'table'));
    assert.equal(doc.example.evidence.status, 'captured_result');
    assert.equal(doc.example.evidence.releaseTag, worker.release.tag);
    assert.deepEqual(doc.example.evidence.sample.rows.map(([sym, volume]) => [sym, Number(volume)]),
      [['IBM', 20], ['MSFT', 10], ['ORCL', 5]]);
  } finally {
    await vite.close();
  }
});
