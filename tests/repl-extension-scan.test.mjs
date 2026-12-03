import assert from 'node:assert/strict';
import { test } from 'node:test';
import { browserExtensionSql, extensionsInSql, namesToPrefetch } from '../src/lib/repl/extension-scan.ts';

test('finds other extensions and leaves out the primary one', () => {
  const sql = `-- setup
INSTALL rapidfuzz FROM community;
LOAD rapidfuzz;
LOAD spatial;
SELECT 1;`;
  assert.deepEqual(extensionsInSql(sql, 'RapidFuzz'), [{ name: 'spatial', source: undefined }]);
});

test('keeps the repository from either statement', () => {
  assert.deepEqual(extensionsInSql('INSTALL foo FROM community; LOAD foo;', 'x'), [{ name: 'foo', source: 'community' }]);
  assert.deepEqual(extensionsInSql("INSTALL foo FROM 'http://localhost:8787';", 'x'), [
    { name: 'foo', source: 'http://localhost:8787' },
  ]);
});

test('loads Query.Farm extensions from community', () => {
  assert.deepEqual(extensionsInSql('LOAD a5 FROM query_farm;', 'x'), [{ name: 'a5', source: 'community' }]);
});

test('ignores comments, file paths and other statements', () => {
  const sql = `-- LOAD commented;
/* LOAD blocked; */
LOAD '/path/to/local.duckdb_extension';
SELECT 'LOAD inside_a_string';`;
  assert.deepEqual(extensionsInSql(sql, 'x'), []);
});

test('adds what a LOAD pulls in, once', () => {
  assert.deepEqual(namesToPrefetch([{ name: 'json' }, { name: 'iceberg' }, { name: 'parquet' }]), [
    'json',
    'iceberg',
    'avro',
    'parquet',
  ]);
});

test('recognizes combined install/load and dotted repository names', () => {
  assert.deepEqual(extensionsInSql(`
    CREATE EXTENSION REPOSITORY IF NOT EXISTS query.farm;
    INSTALL AND LOAD rapidfuzz FROM query.farm;
    /* Also used by this example. */ INSTALL AND LOAD a5 FROM 'query.farm';
    LOAD a5 FROM query.farm;
    INSTALL sample FROM extensions.example.org;
  `, 'rapidfuzz'), [
    { name: 'a5', source: 'community' },
    { name: 'sample', source: 'extensions.example.org' },
  ]);
});

test('native setup uses browser builds for both Query.Farm repository names', () => {
  assert.equal(browserExtensionSql('INSTALL AND LOAD a5 FROM query.farm;'), 'INSTALL AND LOAD a5 FROM community');
  assert.equal(browserExtensionSql("LOAD a5 FROM 'query.farm';"), 'LOAD a5');
  assert.equal(browserExtensionSql('INSTALL a5 FROM query_farm;'), 'INSTALL a5 FROM community');
  assert.equal(browserExtensionSql('/* a second extension */ load a5 from QUERY.FARM;'), '/* a second extension */ LOAD a5');
  assert.equal(browserExtensionSql('INSTALL a5 FROM "query.farm";'), 'INSTALL a5 FROM community');
  for (const sql of ['INSTALL foo FROM query.farming;', "SELECT 'LOAD a5 FROM query.farm;';", "LOAD '/tmp/a5.duckdb_extension';"]) {
    assert.equal(browserExtensionSql(sql), sql);
  }
});
