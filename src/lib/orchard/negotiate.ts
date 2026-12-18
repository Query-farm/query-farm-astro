// Content negotiation for ordinary connector URLs (/products/orchard/connectors/<slug>/).
// A client whose Accept header prefers text/markdown over text/html receives the
// purpose-built connector setup Markdown (the same index.md asset), not a conversion of
// the large HTML catalog. Browsers keep the static HTML. Both carry Vary: Accept and the
// HTTP Link equivalents of the page's alternate/describedby metadata.
// Edge-safe: no catalog imports.
import { connectorLinks } from './agent-links';

interface Range { type: string; subtype: string; q: number; order: number }
function parseAccept(header: string): Range[] {
  return header.split(',').map((part, order) => {
    const [media, ...params] = part.trim().split(';').map(s => s.trim());
    const [type = '', subtype = ''] = media.toLowerCase().split('/');
    let q = 1;
    for (const p of params) {
      const m = p.match(/^q\s*=\s*([0-9.]+)$/i);
      if (m) q = Math.max(0, Math.min(1, Number(m[1]) || 0));
    }
    return { type, subtype, q, order };
  }).filter(r => r.type && r.subtype);
}
/** RFC 9110 matching: the most specific range decides a type's quality. */
function quality(ranges: Range[], type: string, subtype: string) {
  let best: { q: number; specificity: number; order: number } | null = null;
  for (const r of ranges) {
    const specificity = r.type === type && r.subtype === subtype ? 2 : r.type === type && r.subtype === '*' ? 1 : r.type === '*' && r.subtype === '*' ? 0 : -1;
    if (specificity < 0) continue;
    if (!best || specificity > best.specificity) best = { q: r.q, specificity, order: r.order };
  }
  return best ?? { q: 0, specificity: -1, order: Infinity };
}

/** True when the client prefers Markdown to HTML. Ties go to the more specific, then earlier, range. */
export function prefersMarkdown(accept: string | null | undefined) {
  if (!accept) return false;
  const ranges = parseAccept(accept);
  const md = quality(ranges, 'text', 'markdown'), html = quality(ranges, 'text', 'html');
  if (md.q <= 0) return false;
  if (md.q !== html.q) return md.q > html.q;
  if (md.specificity !== html.specificity) return md.specificity > html.specificity;
  return md.order < html.order;
}

export function connectorLinkHeader(slug: string, representation: 'html' | 'markdown') {
  const links = connectorLinks(slug);
  return [
    representation === 'html' ? `<${links.markdown}>; rel="alternate"; type="text/markdown"` : `<${links.html}>; rel="alternate"; type="text/html"`,
    `<${links.json}>; rel="alternate"; type="application/json"`,
    `<${links.llms}>; rel="describedby"; type="text/plain"`,
  ].join(', ');
}

const appendVary = (headers: Headers) => {
  const vary = headers.get('Vary');
  if (!vary) headers.set('Vary', 'Accept');
  else if (!vary.split(',').some(v => v.trim().toLowerCase() === 'accept' || v.trim() === '*')) headers.set('Vary', `${vary}, Accept`);
};

interface Context { request: Request; next(): Promise<Response>; env: { ASSETS: { fetch(input: URL | Request): Promise<Response> } } }

export async function onRequestConnectorPage({ request, next, env }: Context) {
  const url = new URL(request.url);
  const slug = url.pathname.match(/^\/products\/orchard\/connectors\/([a-z0-9-]+)\/$/)?.[1];
  if (!slug || !['GET', 'HEAD'].includes(request.method)) return next();
  if (slug === 'pdf-catalog') {
    url.pathname = '/products/orchard/connectors/pdf-extractor/';
    return Response.redirect(url.href, 301);
  }
  if (prefersMarkdown(request.headers.get('Accept'))) {
    const asset = await env.ASSETS.fetch(new URL(`/products/orchard/connectors/${slug}/index.md`, url));
    if (asset.ok) {
      const headers = new Headers({
        'Content-Type': 'text/markdown; charset=utf-8', 'Vary': 'Accept', 'Link': connectorLinkHeader(slug, 'markdown'),
        'Content-Location': connectorLinks(slug).markdown, 'Cache-Control': asset.headers.get('Cache-Control') ?? 'public, max-age=0, must-revalidate',
        'Content-Signal': 'search=yes, ai-input=yes, ai-train=no', 'X-Content-Type-Options': 'nosniff',
      });
      const etag = asset.headers.get('ETag');
      if (etag) headers.set('ETag', `W/"md-${etag.replace(/^W\//, '').replaceAll('"', '')}"`);
      return new Response(request.method === 'HEAD' ? null : asset.body, { status: 200, headers });
    }
    // No Markdown for this path (unknown slug): serve whatever the static site has.
  }
  const response = await next();
  const headers = new Headers(response.headers);
  appendVary(headers);
  if (response.ok && (headers.get('Content-Type') ?? '').includes('text/html')) headers.set('Link', connectorLinkHeader(slug, 'html'));
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}
