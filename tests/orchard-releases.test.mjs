import assert from 'node:assert/strict';
import test from 'node:test';
import { catalogEntries, checkReleases, formatReport, githubQuery, referenceIssues } from '../scripts/vgi-workers/check-releases.mjs';

function worker(repo = 'vgi-demo', tag = 'v1.0.0') {
  return { repo, repo_url: `https://github.com/Query-farm/${repo}`, release: { tag, assets: [] },
    run: { location_example: `github-auto://Query-farm/${repo}@${tag}` } };
}

function released(repo = 'vgi-demo', tag = 'v1.0.0', changes = {}) {
  return { nameWithOwner: `Query-farm/${repo}`, latestRelease: { tagName: tag,
    isDraft: false, isPrerelease: false, publishedAt: '2026-11-25T00:00:00Z',
    url: `https://github.com/Query-farm/${repo}/releases/tag/${tag}`, ...changes } };
}

test('compares exact GitHub latest releases, including a saved prerelease or higher version', async () => {
  const report = await checkReleases({ workers: [worker(), worker('vgi-old', 'v0.9.0'), worker('vgi-rc', 'v2.0.0rc1'), worker('vgi-new', 'v3.0.0')] }, {
    query: async query => {
      assert.match(query, /latestRelease/);
      assert.doesNotMatch(query, /releases\(|refs\(/);
      return { data: { r0: released(), r1: released('vgi-old'), r2: released('vgi-rc'), r3: released('vgi-new') } };
    },
  });
  assert.equal(report.ok, false);
  assert.deepEqual(report.counts, { current: 1, stale: 3, inconsistent: 0, error: 0 });
  assert.match(formatReport(report), /vgi-old: saved v0.9.0; GitHub v1.0.0 \[stale\]/);
});

test('queries every catalog worker in bounded batches without downloading artifacts', async () => {
  const workers = Array.from({ length: 217 }, (_, i) => worker(`vgi-${i}`));
  let calls = 0;
  const seen = [];
  const report = await checkReleases({ workers }, { query: async query => {
    calls++;
    const matches = [...query.matchAll(/(r\d+): repository\(owner: "Query-farm", name: "(vgi-\d+)"\)/g)];
    assert.ok(matches.length <= 50);
    seen.push(...matches.map(match => match[2]));
    return { data: Object.fromEntries(matches.map(match => [match[1], released(match[2])])) };
  } });
  assert.equal(report.ok, true);
  assert.equal(calls, 5);
  assert.equal(report.total, 217);
  assert.deepEqual(seen, workers.map(worker => worker.repo));
});

test('missing or partial GitHub responses cannot pass', async () => {
  const report = await checkReleases({ workers: [worker(), worker('vgi-missing'), worker('vgi-error')] }, {
    query: async () => ({ data: { r0: released(), r1: null, r2: released('vgi-error') },
      errors: [{ path: ['r2', 'latestRelease'], message: 'unavailable' }] }),
  });
  assert.deepEqual(report.counts, { current: 1, stale: 0, inconsistent: 0, error: 2 });
  for (const payload of [{}, { data: { r0: null } },
    { data: { r0: released() }, errors: [{ message: 'Rate limited' }] },
    { data: { r0: released() }, errors: [{ path: ['unexpected'], message: 'Partial response' }] }]) {
    const result = await checkReleases({ workers: [worker()] }, { query: async () => payload });
    assert.equal(result.ok, false);
    assert.equal(result.counts.error, 1);
  }
});

test('no release, drafts, prereleases and renamed repositories fail verification', async () => {
  for (const remote of [
    { nameWithOwner: 'Query-farm/vgi-demo', latestRelease: null },
    released('vgi-demo', 'v1.0.0', { isDraft: true }),
    released('vgi-demo', 'v1.0.0', { isPrerelease: true }),
    released('vgi-demo', 'v1.0.0', { publishedAt: null }),
    released('vgi-renamed'),
  ]) {
    const report = await checkReleases({ workers: [worker()] }, { query: async () => ({ data: { r0: remote } }) });
    assert.equal(report.ok, false);
    assert.equal(report.counts.error, 1);
  }
});

test('rejects empty, duplicate and invalid catalog repositories before making requests', async () => {
  for (const catalog of [{}, { workers: [] }, { workers: [worker(), worker()] },
    { workers: [{ ...worker(), repo_url: 'https://example.com/Query-farm/vgi-demo' }] }]) {
    await assert.rejects(checkReleases(catalog, { query: () => assert.fail('Must validate before calling GitHub') }));
  }
  const missing = worker();
  delete missing.release.tag;
  const report = await checkReleases({ workers: [missing] }, { query: async () => ({ data: { r0: released() } }) });
  assert.equal(report.counts.inconsistent, 1);
});

test('a current release label cannot conceal stale Python, Docker, JAR or asset pins', async () => {
  const entry = worker();
  entry.run = {
    uvx: 'uvx --from git+https://github.com/Query-farm/vgi-demo@v0.9.0 worker',
    location_example: 'uv run --with git+https://github.com/Query-farm/vgi-demo@v1.0.0 https://raw.githubusercontent.com/Query-farm/vgi-demo/v0.9.0/worker.py',
    docker: 'docker://ghcr.io/query-farm/vgi-demo:0.9.0',
    command: 'java -jar vgi-demo-v0.9.0.jar',
  };
  entry.verification = { location: 'github-auto://Query-farm/vgi-demo@v0.9.0' };
  entry.release.assets = [{ name: 'vgi-demo-v1.0.0.jar', url: 'https://github.com/Query-farm/vgi-demo/releases/download/v0.9.0/vgi-demo-v1.0.0.jar' }];
  const report = await checkReleases({ workers: [entry] }, { query: async () => ({ data: { r0: released() } }) });
  assert.equal(report.counts.inconsistent, 1);
  assert.equal(report.workers[0].issues.length, 6);
});

test('matching release locations and unversioned hosted URLs pass local consistency checks', () => {
  const entry = worker();
  entry.run = {
    uvx: 'uvx --from git+https://github.com/Query-farm/vgi-demo@v1.0.0 worker',
    location_example: 'uv run --with git+https://github.com/Query-farm/vgi-demo@v1.0.0 https://raw.githubusercontent.com/Query-farm/vgi-demo/v1.0.0/worker.py',
    docker: 'oci://ghcr.io/query-farm/vgi-demo:1.0.0',
    command: 'java -jar /tmp/downloads/vgi-demo-v1.0.0.jar',
  };
  entry.verification = { location: 'https://demo.vgi.query.farm' };
  entry.release.assets = [{ name: 'vgi-demo-v1.0.0.jar', url: 'https://github.com/Query-farm/vgi-demo/releases/download/v1.0.0/vgi-demo-v1.0.0.jar' }];
  assert.deepEqual(referenceIssues(catalogEntries({ workers: [entry] })[0]), []);
});

test('transport uses only GraphQL metadata and retries transient failures', async () => {
  const statuses = [503, 200];
  const response = await githubQuery('query { viewer { login } }', {
    token: 'test-token', sleep: async () => {},
    fetchImpl: async (url, options) => {
      assert.equal(url, 'https://api.github.com/graphql');
      assert.equal(options.method, 'POST');
      assert.equal(options.headers.Authorization, 'Bearer test-token');
      return new Response(JSON.stringify({ data: { viewer: { login: 'test' } } }), { status: statuses.shift() });
    },
  });
  assert.equal(statuses.length, 0);
  assert.equal(response.data.viewer.login, 'test');
});

test('authentication, rate limits and network outages are failures rather than a stale cache fallback', async () => {
  for (const status of [401, 403, 429]) {
    let calls = 0;
    await assert.rejects(githubQuery('query {}', { token: 'test-token', fetchImpl: async () => {
      calls++;
      return new Response('', { status });
    } }), new RegExp(`HTTP ${status}`));
    assert.equal(calls, 1);
  }
  let calls = 0;
  const report = await checkReleases({ workers: [worker()] }, {
    query: query => githubQuery(query, { token: 'test-token', sleep: async () => {}, fetchImpl: async () => {
      calls++;
      throw new Error('offline');
    } }),
  });
  assert.equal(calls, 3);
  assert.equal(report.counts.error, 1);
  assert.equal(report.ok, false);
});
