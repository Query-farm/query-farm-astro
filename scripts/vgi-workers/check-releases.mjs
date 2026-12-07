#!/usr/bin/env node
// Compare the website snapshot with GitHub release metadata. No worker is run.
import { execFileSync } from 'node:child_process';
import { appendFile, mkdir, writeFile } from 'node:fs/promises';
import { basename, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { setTimeout as delay } from 'node:timers/promises';
import { CATALOG_DIR, readCatalog } from './catalog-store.mjs';

const CATALOG = CATALOG_DIR; // one JSON per worker; --catalog also takes a legacy single .json
const BATCH_SIZE = 50;
const escapeRegex = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function catalogEntries(catalog) {
  if (!Array.isArray(catalog?.workers) || !catalog.workers.length) {
    throw new Error('The catalog must contain workers; an empty catalog cannot pass the release check.');
  }
  const seen = new Set();
  return catalog.workers.map(worker => {
    const match = /^https:\/\/github\.com\/([\w.-]+)\/([\w.-]+)\/?$/.exec(worker.repo_url ?? '');
    if (!match || match[2] !== worker.repo) throw new Error(`Invalid GitHub repository for ${worker.repo ?? '(missing repo)'}.`);
    const fullName = `${match[1]}/${match[2]}`;
    if (seen.has(fullName.toLowerCase())) throw new Error(`Duplicate repository: ${fullName}.`);
    seen.add(fullName.toLowerCase());
    return { worker, owner: match[1], name: match[2], fullName, pinned: worker.release?.tag ?? null };
  });
}

// Check explicit pins in generated install/verification locations as well as the
// release label. A newer label must not conceal an older uv, Docker or JAR command.
// Hosted endpoint URLs have no release pin and are deliberately not probed here.
export function referenceIssues({ worker, fullName, pinned }) {
  if (typeof pinned !== 'string' || !pinned.trim()) return ['Missing catalog release tag.'];
  const issues = [];
  const repo = escapeRegex(fullName);
  const locations = Object.entries(worker.run ?? {}).filter(([key]) =>
    ['command', 'location_example', 'github_auto', 'uvx', 'docker'].includes(key));
  locations.push(['verification.location', worker.verification?.location]);
  const jars = (worker.release?.assets ?? []).filter(asset => asset.name.endsWith('.jar'));
  for (const [field, value] of locations) {
    if (typeof value !== 'string') continue;
    for (const match of value.matchAll(new RegExp(`(?:github-auto://|(?:git\\+)?https://github\\.com/)${repo}(?:\\.git)?@([^\\s'";]+)`, 'gi'))) {
      if (match[1] !== pinned) issues.push(`${field} pins ${match[1]}; expected ${pinned}.`);
    }
    for (const match of value.matchAll(new RegExp(`https://raw\\.githubusercontent\\.com/${repo}/([^\\s'";]+)`, 'gi'))) {
      if (!match[1].startsWith(`${pinned}/`) && !match[1].startsWith(`${encodeURIComponent(pinned)}/`)) {
        issues.push(`${field} uses a raw script outside release ${pinned}.`);
      }
    }
    for (const match of value.matchAll(new RegExp(`(?:docker|oci)://ghcr\\.io/${repo}:([^\\s'";]+)`, 'gi'))) {
      if (match[1] !== pinned.replace(/^v/, '')) issues.push(`${field} pins Docker ${match[1]}; expected ${pinned.replace(/^v/, '')}.`);
    }
    const jar = /\bjava\s+-jar\s+["']?([^\s"']+)/.exec(value);
    if (jar && !jars.some(asset => asset.name === basename(jar[1]))) {
      issues.push(`${field} uses a JAR absent from release ${pinned}.`);
    }
  }
  for (const asset of worker.release?.assets ?? []) {
    const prefix = `https://github.com/${fullName}/releases/download/`;
    if (!asset.url?.startsWith(`${prefix}${pinned}/`) && !asset.url?.startsWith(`${prefix}${encodeURIComponent(pinned)}/`)) {
      issues.push(`Asset ${asset.name} does not reference release ${pinned}.`);
    }
  }
  return issues;
}

export async function githubQuery(query, { token, fetchImpl = fetch, sleep = delay } = {}) {
  if (!token) throw new Error('Set GH_TOKEN or GITHUB_TOKEN, or sign in with gh auth login.');
  for (let attempt = 0; attempt < 3; attempt++) {
    let response;
    try {
      response = await fetchImpl('https://api.github.com/graphql', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'orchard-release-check' },
        body: JSON.stringify({ query }),
        signal: AbortSignal.timeout(20_000),
      });
    } catch {
      if (attempt === 2) throw new Error('GitHub request failed or timed out; release freshness could not be verified.');
      await sleep(500 * (attempt + 1));
      continue;
    }
    if (response.status >= 500 && attempt < 2) {
      await response.arrayBuffer();
      await sleep(500 * (attempt + 1));
      continue;
    }
    if (!response.ok) {
      throw new Error(`GitHub HTTP ${response.status}; check authentication, rate limits and GitHub availability.`);
    }
    return response.json();
  }
}

export async function checkReleases(catalog, { query = githubQuery } = {}) {
  const entries = catalogEntries(catalog);
  const workers = [];
  for (let start = 0; start < entries.length; start += BATCH_SIZE) {
    const batch = entries.slice(start, start + BATCH_SIZE);
    // latestRelease follows GitHub's designated latest release, rather than
    // sorting tag strings or assuming the newest tag is a published release.
    const fields = batch.map((entry, i) => `r${i}: repository(owner: ${JSON.stringify(entry.owner)}, name: ${JSON.stringify(entry.name)}) {
      nameWithOwner latestRelease { tagName isDraft isPrerelease publishedAt url }
    }`).join('\n');
    let payload;
    let requestError;
    try {
      payload = await query(`query OrchardReleasePins { ${fields} }`);
    } catch (error) {
      requestError = error.message;
    }
    batch.forEach((entry, i) => {
      const key = `r${i}`;
      const repository = payload?.data?.[key];
      const release = repository?.latestRelease;
      const issues = referenceIssues(entry);
      const apiErrors = payload?.errors?.filter(error =>
        !batch.some((_, index) => error.path?.[0] === `r${index}`) || error.path[0] === key) ?? [];
      let error = requestError;
      if (!error && apiErrors.length) error = 'GitHub returned a GraphQL error for this repository.';
      if (!error && !repository) error = 'Repository missing, inaccessible, or absent from the GitHub response.';
      if (!error && repository.nameWithOwner?.toLowerCase() !== entry.fullName.toLowerCase()) error = 'Repository identity changed; update its catalog URL.';
      if (!error && (!release?.tagName || !release.publishedAt || release.isDraft !== false || release.isPrerelease !== false)) {
        error = 'GitHub did not return a published, non-prerelease latest release.';
      }
      const status = error ? 'error' : !entry.pinned ? 'inconsistent' : entry.pinned !== release.tagName ? 'stale' : issues.length ? 'inconsistent' : 'current';
      if (error) issues.unshift(error);
      workers.push({ repo: entry.fullName, pinned: entry.pinned, latest: release?.tagName ?? null,
        release_url: release?.url ?? null, published_at: release?.publishedAt ?? null, status, issues });
    });
  }
  const counts = { current: 0, stale: 0, inconsistent: 0, error: 0 };
  for (const worker of workers) counts[worker.status]++;
  return { checked_at: new Date().toISOString(), source: 'GitHub GraphQL Repository.latestRelease',
    total: workers.length, counts, ok: counts.current === workers.length, workers };
}

export function formatReport(report) {
  const { current, stale, inconsistent, error } = report.counts;
  const lines = [`Orchard releases: ${current}/${report.total} current; ${stale} stale, ${inconsistent} inconsistent, ${error} unverified.`];
  for (const worker of report.workers.filter(worker => worker.status !== 'current')) {
    lines.push(`- ${worker.repo}: saved ${worker.pinned ?? '(missing)'}; GitHub ${worker.latest ?? '(unknown)'} [${worker.status}]`);
    for (const issue of worker.issues) lines.push(`  ${issue}`);
  }
  if (!report.ok) lines.push('Refresh affected catalog records with harvest.py and refresh-protocol.py; do not just change the release label. See README.md.');
  return lines.join('\n');
}

function githubToken() {
  const token = process.env.GH_TOKEN || process.env.GITHUB_TOKEN;
  if (token) return token;
  try {
    return execFileSync('gh', ['auth', 'token', '--hostname', 'github.com'], {
      encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 10_000,
    }).trim();
  } catch {
    throw new Error('Set GH_TOKEN or GITHUB_TOKEN, or sign in with gh auth login.');
  }
}

async function main() {
  const { values } = parseArgs({ options: {
    catalog: { type: 'string', default: CATALOG },
    report: { type: 'string' },
    help: { type: 'boolean' },
  } });
  if (values.help) {
    console.log('Usage: npm run check:orchard-releases -- [--catalog FILE] [--report FILE]\nChecks GitHub metadata and saved install pins. Never runs workers or changes catalog data.');
    return;
  }
  const catalog = readCatalog(values.catalog);
  catalogEntries(catalog);
  const token = githubToken();
  const report = await checkReleases(catalog, { query: query => githubQuery(query, { token }) });
  const summary = formatReport(report);
  console.log(summary);
  if (values.report) {
    await mkdir(dirname(resolve(values.report)), { recursive: true });
    await writeFile(values.report, JSON.stringify(report, null, 2) + '\n');
  }
  if (process.env.GITHUB_STEP_SUMMARY) {
    // A text block keeps release names from being interpreted as Markdown.
    const escaped = summary.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
    await appendFile(process.env.GITHUB_STEP_SUMMARY, `### Orchard release freshness\n\n<pre>${escaped}</pre>\n`);
  }
  process.exitCode = report.ok ? 0 : report.counts.error ? 2 : 1;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => {
    console.error(`[orchard-releases] ${error.message}`);
    process.exitCode = 2;
  });
}
