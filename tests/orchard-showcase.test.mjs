import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createServer } from 'vite';
import { chooseLeadExample, exampleSql, isProbeExample } from '../src/data/vgi-workers/example-sql.ts';
import { formatExampleSql } from '../src/data/vgi-workers/format-sql.ts';

test('curated SQL remains the lead when no output was captured', () => {
  const curated = { title: 'Validate email addresses', sql: 'SELECT conform.main.email(value)' };
  assert.deepEqual(chooseLeadExample(curated, () => assert.fail('must not substitute a captured test')), curated);
});

test('serialized statement arrays become a copyable SQL script', () => {
  assert.equal(exampleSql('["SET VARIABLE x = 1", "SELECT getvariable(\'x\');"]'), "SET VARIABLE x = 1;\nSELECT getvariable('x');");
  assert.equal(exampleSql("SELECT '[1, 2]'"), "SELECT '[1, 2]'");
});

test('automatic selection rejects probes without rejecting matching words in data', () => {
  for (const sql of ['SELECT * FROM s.t LIMIT 0', 'DESCRIBE SELECT * FROM s.t', 'SELECT count(*) > 0 FROM s.t', 'SELECT * FROM information_schema.tables', 'SELECT * FROM fixture_accounts']) {
    assert.equal(isProbeExample(sql), true, sql);
  }
  for (const sql of ["SELECT 'LIMIT 0' AS explanation, 1 AS id", 'SELECT region, count(*) FROM accounts GROUP BY region', 'SELECT name, value FROM metrics LIMIT 10']) {
    assert.equal(isProbeExample(sql), false, sql);
  }
});

test('display formatting preserves fixed-width fields, message separators and quoted SQL', () => {
  const inputs = [
    "SELECT 'Alice     0012' AS fixed_width_record, 'Bob       0042' AS another_fixed_width_record FROM input_records WHERE active",
    "SELECT 'MSH|^~\\&|APP\rPID|1||123' AS admission_message, 'Long enough to exercise line wrapping' AS explanation FROM messages",
    "SELECT 'it''s FROM here,  with spaces' AS quoted_input, 'another long literal for wrapping' AS description FROM input_records",
    "SELECT '\\' AS separator, 'FROM inside a literal must stay here' AS input, 'extra-long description' AS description FROM input_records",
  ];
  for (const sql of inputs) {
    const literals = sql.match(/'(?:''|[^'])*'/g);
    const formatted = formatExampleSql(sql);
    assert.deepEqual(formatted.match(/'(?:''|[^'])*'/g), literals);
  }
  const script = "SET VARIABLE x = 'a  b';\n-- preserve the next statement\nSELECT getvariable('x');";
  assert.equal(formatExampleSql(script), script);
});

test('every listed connector has a useful lead shared by its setup instructions', async () => {
  const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom' });
  try {
    const { workers, leadExampleFor, starterQuery, showcaseFor, pinnedInstallMethods } = await vite.ssrLoadModule('/src/data/vgi-workers/index.ts');
    for (const w of workers) {
      assert.match(w.verification.environment.protocol_version, /^3\.4(?:\.\d+)?$/, w.slug);
      assert.equal(w.verification.environment.engine_version, 'v2.0.1', w.slug);
      const lead = leadExampleFor(w);
      assert.ok(lead, `${w.slug}: missing lead example`);
      assert.equal(starterQuery(w), lead.sql, `${w.slug}: setup must use the lead example`);
      assert.doesNotMatch(lead.sql, /\bLIMIT\s+0\b|^\s*DESCRIBE\b/i, w.slug);
      assert.ok(lead.title.length <= 100, `${w.slug}: concise heading`);
      for (const method of pinnedInstallMethods(w)) {
        const normal = w.installMethods.find(m => m.id === method.id);
        assert.ok(normal, `${w.slug}: pin only supported installation methods`);
        assert.notEqual(method.id, 'hosted', `${w.slug}: a hosted URL cannot pin a release`);
        const code = method.steps.map(step => step.code).join('\n');
        if (method.id === 'github') {
          assert.ok(code.includes(`@${w.release.tag}`), `${w.slug}: production command pins the verified release`);
          assert.ok(!normal.steps[0].code.includes(`@${w.release.tag}`), `${w.slug}: quick start still resolves latest`);
        } else {
          assert.equal(code, normal.steps.map(step => step.code).join('\n'), `${w.slug}: preserve existing Python and Docker pins`);
        }
      }
    }
    const conform = leadExampleFor(workers.find(w => w.slug === 'conform'));
    assert.match(conform.sql, /email/i);
    const stripe = leadExampleFor(workers.find(w => w.slug === 'stripe'));
    assert.equal(stripe.requiresCredentials, true);
    assert.match(stripe.sql, /GROUP BY customer, customer_name, customer_email, currency/);
    const cache = JSON.parse(readFileSync(new URL('../src/data/vgi-workers/results.generated.json', import.meta.url), 'utf8'));
    const example = Object.entries(cache.workers).flatMap(([repo, w]) => Object.entries(w.results).map(([sql, result]) => ({ repo, sql, result })))
      .find(e => e.result.protocol_version === '3.4.0' && e.result.engine_version === '2.0.1' && e.result.rows.length === 1 && e.result.columns.length >= 2 && !isProbeExample(e.sql));
    assert.ok(example);
    assert.ok(showcaseFor({ repo: example.repo, slug: 'uncurated', example_queries: [{ sql: example.sql }] }), 'useful single-row tables are eligible');
  } finally {
    await vite.close();
  }
});
