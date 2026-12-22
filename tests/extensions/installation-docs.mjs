import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parse } from 'parse5';

export const dist = resolve(process.env.EXTENSION_DOCS_DIST ?? 'dist');
export const readPage = path => readFileSync(resolve(dist, path), 'utf8');
export const attribute = (node, name) => node.attrs?.find(attr => attr.name === name)?.value;

export function* elements(node) {
  if (node.tagName) yield node;
  for (const child of node.childNodes ?? []) yield* elements(child);
}

export function text(node) {
  return node.nodeName === '#text' ? node.value : (node.childNodes ?? []).map(text).join('');
}

export function codeText(code) {
  const lines = (code.childNodes ?? []).filter(node =>
    (attribute(node, 'class') ?? '').split(/\s+/).includes('ec-line'));
  return (lines.length ? lines.map(text).join('\n') : text(code)).trim();
}

function hasAncestor(node, predicate) {
  for (let parent = node.parentNode; parent; parent = parent.parentNode) {
    if (predicate(parent)) return true;
  }
  return false;
}

function isHaybarn(node) {
  return hasAncestor(node, parent => attribute(parent, 'data-tab') === 'haybarn'
    || (parent.tagName === 'details'
    && parent.childNodes.some(child => child.tagName === 'summary' && text(child).trim() === 'Haybarn')));
}

function isLegacy(node) {
  return hasAncestor(node, parent => attribute(parent, 'data-tab') === 'v1.5'
    || (parent.tagName === 'details'
    && parent.childNodes.some(child => child.tagName === 'summary'
      && text(child).trim() === 'DuckDB versions before 2.0')));
}

// Discover coverage from the published catalog, including extensions with no
// WASM runner. Missing pages and missing catalog data must fail, not skip.
export function publicExtensions() {
  const nodes = [...elements(parse(readPage('products/extensions/index.html')))];
  const data = nodes.filter(node => node.tagName === 'script'
    && attribute(node, 'type') === 'application/ld+json').flatMap(node => JSON.parse(text(node)));
  const items = data.find(item => item['@type'] === 'CollectionPage')?.mainEntity?.itemListElement;
  assert.ok(items?.length, 'Built extension catalog must list its public extensions. Run npm run build first.');
  return items.map(item => {
    const slug = new URL(item.url).pathname.match(/^\/products\/extensions\/([a-z0-9_]+)\/?$/)?.[1];
    assert.ok(slug, `Invalid extension link: ${item.url}`);
    const metadata = JSON.parse(readFileSync(`src/data/extensions/${slug}/augment/metadata.json`, 'utf8'));
    // Open Prompt's published binary name differs from its page/metadata slug.
    const name = slug === 'openprompt' ? 'open_prompt' : metadata.name;
    assert.match(name, /^[a-z0-9_]+$/i);
    return { slug, name, path: `products/extensions/${slug}/index.html` };
  });
}

export function checkInstallation(html, name, { catalog = false } = {}) {
  const nodes = [...elements(parse(html))];
  const section = catalog ? nodes.find(node => node.tagName === 'main')
    : nodes.find(node => attribute(node, 'id') === 'quick-install');
  assert.ok(section, `${name}: missing installation section`);
  const codes = [...elements(section)].filter(node => node.tagName === 'code');
  const blocks = codes.filter(node => hasAncestor(node, parent => parent.tagName === 'pre'));
  const installSql = codeText(blocks.find(node => !isLegacy(node) && !isHaybarn(node)) ?? { childNodes: [] });
  const required = [
    /CREATE\s+EXTENSION\s+REPOSITORY\s+IF\s+NOT\s+EXISTS\s+query\.farm\s*;/i,
    new RegExp(`INSTALL\\s+AND\\s+LOAD\\s+${name}\\s+FROM\\s+query\\.farm\\s*;`, 'i'),
  ];
  assert.doesNotMatch(installSql, /allow_extension_repositories|WITH\s+PREFIX/i,
    `${name}: current setup must use host discovery without an opt-in`);
  let previous = -1;
  for (const pattern of required) {
    const match = pattern.exec(installSql);
    assert.ok(match, `${name}: native installation is missing ${pattern}`);
    assert.ok(match.index > previous, `${name}: repository setup must precede INSTALL and LOAD`);
    previous = match.index;
  }
  const reload = codes.find(node => !hasAncestor(node, parent => parent.tagName === 'pre')
    && new RegExp(`^LOAD\\s+${name}\\s+FROM\\s+query\\.farm\\s*;$`, 'i').test(codeText(node)));
  // The catalog shows the later-session LOAD on its own line in the setup block.
  const reloadSql = reload ? codeText(reload) : installSql.match(new RegExp(`^LOAD\\s+${name}\\s+FROM\\s+query\\.farm\\s*;`, 'im'))?.[0];
  assert.ok(reloadSql, `${name}: missing later-session LOAD command`);
  // Haybarn verifies its own signing key, so it must never get DuckDB's host.
  // It serves its builds from its built-in community repository; the root of
  // haybarn-extensions.query.farm has none of these extensions.
  const haybarnSql = blocks.filter(isHaybarn).map(codeText).join('\n');
  if (haybarnSql) {
    assert.match(haybarnSql, new RegExp(`INSTALL\\s+${name}\\s+FROM\\s+community\\s*;\\s*LOAD\\s+${name}\\s*;`, 'i'), `${name}: Haybarn must install from its community repository`);
    assert.doesNotMatch(haybarnSql, /EXTENSION\s+REPOSITORY|FROM\s+query[._]farm/i, `${name}: Haybarn must not use DuckDB's repository`);
  }
  const legacySql = blocks.filter(isLegacy).map(codeText).join('\n');
  if (name !== 'vgi') assert.match(legacySql, new RegExp(`INSTALL\\s+${name}\\s+FROM\\s+community\\s*;`, 'i'));
  if (name !== 'vgi') assert.match(legacySql, new RegExp(`LOAD\\s+${name}\\s*;`, 'i'));
  return { installSql, reloadSql };
}

export function checkExampleRepositories(html, names, path) {
  const commands = new RegExp(`\\b(INSTALL(?:\\s+AND\\s+LOAD)?|LOAD)\\s+["']?(${names.join('|')})["']?(?:\\s+FROM\\s+([^;]+?))?\\s*;`, 'gi');
  for (const node of elements(parse(html))) {
    if (node.tagName !== 'code' || isLegacy(node) || isHaybarn(node)) continue;
    for (const match of codeText(node).matchAll(commands)) {
      assert.equal(match[3]?.trim().toLowerCase(), 'query.farm',
        `${path}: current examples must use query.farm: ${match[0]}`);
    }
  }
}
