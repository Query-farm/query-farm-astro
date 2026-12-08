import { readFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { parse } from 'parse5';
import { createSearchHandler } from '../../src/lib/orchard/search.ts';
import { SEARCH_PATH } from '../../src/lib/orchard/search-index.ts';
import { createObjectHandler, parseObjectResourcePath } from '../../src/lib/orchard/object-resources.ts';
import { prefersMarkdown } from '../../src/lib/orchard/negotiate.ts';

// Use the same HTML-to-text conversion and response budgets in both conditions.
function htmlText(html) {
  const root = parse(html);
  const findMain = node => node.tagName === 'main' ? node : (node.childNodes ?? []).map(findMain).find(Boolean);
  function visit(node) {
    if (['script', 'style', 'nav', 'footer'].includes(node.tagName)) return '';
    if (node.nodeName === '#text') return node.value;
    const text = (node.childNodes ?? []).map(visit).join('');
    if (node.tagName === 'a') {
      const href = node.attrs?.find(a => a.name === 'href')?.value;
      return href ? `[${text}](${href})` : text;
    }
    return ['p', 'pre', 'div', 'section', 'li', 'h1', 'h2', 'h3', 'tr', 'details'].includes(node.tagName) ? `\n${text}\n` : text;
  }
  return visit(findMain(root) ?? root).replace(/\n[ \t]+/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

// accept: the Accept header the simulated client sends. Connector pages honour it as the
// deployed Pages Function does (functions/products/orchard/connectors/[slug]/index.ts).
export function createResourceReader({ directory, condition = 'agent', trace = [], maxRequests = 20, maxBytes = 256 * 1024, accept = null }) {
  const root = resolve(directory);
  const handler = createSearchHandler();
  const objects = createObjectHandler();
  let bytes = 0;
  async function asset(path) {
    const decoded = decodeURIComponent(path);
    const filename = resolve(root, `.${decoded}${decoded.endsWith('/') ? 'index.html' : ''}`);
    if (!filename.startsWith(root + sep)) throw new Error('Path outside documentation root');
    return readFile(filename);
  }
  return async function readDocument(input, offset = 0) {
    const started = performance.now();
    const reject = (status, error) => {
      trace.push({ url: String(input), status, offset, sourceBytes: 0, deliveredBytes: 0, milliseconds: Math.round((performance.now() - started) * 100) / 100 });
      return { status, error };
    };
    if (trace.length >= maxRequests) return reject(429, 'Document request budget exhausted.');
    let url;
    try { url = new URL(input, 'https://query.farm'); }
    catch { return reject(400, 'Invalid URL.'); }
    if (url.username || url.password || url.origin !== 'https://query.farm' || !url.pathname.startsWith('/products/orchard/')) return reject(400, 'Use the Orchard documentation on https://query.farm only.');
    url.hash = '';
    let status = 200, body, sourceBytes = 0;
    try {
      const negotiated = condition === 'agent' && /^\/products\/orchard\/connectors\/[a-z0-9-]+\/$/.test(url.pathname) && prefersMarkdown(accept);
      if (negotiated) {
        const raw = await asset(`${url.pathname}index.md`);
        sourceBytes = raw.length;
        body = raw.toString();
      } else if (condition === 'agent' && (url.pathname === SEARCH_PATH || parseObjectResourcePath(url.pathname))) {
        const serve = url.pathname === SEARCH_PATH ? handler : objects;
        const response = await serve({ request: new Request(url), env: { ASSETS: { fetch: async target => {
          try { return new Response(await asset(target.pathname)); } catch { return new Response(null, { status: 404 }); }
        } } } });
        status = response.status;
        body = await response.text();
        sourceBytes = Buffer.byteLength(body);
      } else {
        if (condition === 'baseline' && (/\/api\/v1\//.test(url.pathname) || /(?:\.md|llms\.txt)$/.test(url.pathname))) throw new Error('New agent resources are excluded from the baseline');
        const raw = await asset(url.pathname);
        sourceBytes = raw.length;
        body = !extname(url.pathname) || url.pathname.endsWith('/') || url.pathname.endsWith('.html') ? htmlText(raw.toString()) : raw.toString();
      }
    } catch { status = 404; body = 'Document unavailable in this condition. Follow a link from the supplied entry point.'; }
    if (!Number.isSafeInteger(offset) || offset < 0 || offset > body.length) { status = 400; body = 'Invalid document offset.'; offset = 0; }
    const content = body.slice(offset, offset + 24_000);
    const deliveredBytes = Buffer.byteLength(content);
    if (bytes + deliveredBytes > maxBytes) return reject(429, 'Document byte budget exhausted.');
    bytes += deliveredBytes;
    const record = { url: url.href, status, offset, sourceBytes, deliveredBytes, milliseconds: Math.round((performance.now() - started) * 100) / 100 };
    trace.push(record);
    return { ...record, content, totalCharacters: body.length, nextOffset: offset + content.length < body.length ? offset + content.length : null };
  };
}
