import { objectResourceMarkdown, objectResourcePart } from './object-markdown';
import { PART_PATTERN } from './object-reference';
import { parseReadableObjectPath } from './agent-links';

// Each connector's object documents are split into hashed shards. Small connectors use
// OBJECT_SHARDS; a large one (vgi-aws: ~70 MB of documents) uses enough shards to keep
// each one near SHARD_TARGET_BYTES, and publishes the count in shards.json, which the
// handler reads first. Without a shards.json the count is OBJECT_SHARDS.
export const OBJECT_SHARDS = 4;
export const SHARD_TARGET_BYTES = 3 * 1024 * 1024;
export const shardCountFor = (totalBytes: number) => Math.max(OBJECT_SHARDS, Math.ceil(totalBytes / SHARD_TARGET_BYTES));
export function objectShard(id: string, shards = OBJECT_SHARDS) {
  let hash = 2166136261;
  for (const char of id) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  return (hash >>> 0) % shards;
}
export const shardManifestPath = (slug: string) => `/orchard-agent-data/${slug}/shards.json`;
export const objectAssetPath = (slug: string, id: string, shards = OBJECT_SHARDS) => `/orchard-agent-data/${slug}/${objectShard(id, shards)}.json`;
/**
 * Object resource paths: JSON at api/v1/connectors/<slug>/objects/<id>.json; Markdown only at
 * the readable connectors/<slug>/objects/<kind>/<schema>/<name>.md, with optional /<part>.md parts.
 */
export function parseObjectResourcePath(pathname: string): { slug: string; id: string; part?: string; format: 'json' | 'md' } | null {
  const json = pathname.match(/^\/products\/orchard\/api\/v1\/connectors\/([a-z0-9-]+)\/objects\/([A-Za-z0-9_.-]+)\.json$/);
  if (json) return { slug: json[1], id: json[2], format: 'json' };
  const md = pathname.match(/^\/products\/orchard\/connectors\/([a-z0-9-]+)\/objects\/(.+)\.md$/);
  if (!md) return null;
  const readable = parseReadableObjectPath(md[2]);
  return readable ? { slug: md[1], ...readable, format: 'md' } : null;
}

export interface ObjectBundle { schemaVersion: 1; connector: string; documents: Record<string, { json: string }> }
interface Context { request: Request; env: { ASSETS: { fetch(url: URL): Promise<Response> } } }

export function createObjectHandler() {
  // Bound retained text by bytes and entries. Oversized shards are served once.
  const cache = new Map<string, { data: ObjectBundle; bytes: number }>();
  const pending = new Map<string, Promise<ObjectBundle>>();
  const shardCounts = new Map<string, number>();
  let retained = 0;
  return async ({ request, env }: Context) => {
    const headers = { 'Content-Signal': 'search=yes, ai-input=yes, ai-train=no', 'X-Content-Type-Options': 'nosniff' };
    const respond = (body: string, type: string, status = 200, extra = {}) => new Response(request.method === 'HEAD' ? null : body, {
      status, headers: { ...headers, 'Content-Type': `${type}; charset=utf-8`,
        'Cache-Control': status === 200 ? 'public, max-age=60, s-maxage=300' : 'no-store', ...extra },
    });
    const error = (code: string, status: number) => respond(JSON.stringify({ error: { code } }), 'application/json', status);
    if (!['GET', 'HEAD'].includes(request.method)) return respond(JSON.stringify({ error: { code: 'method_not_allowed' } }), 'application/json', 405, { Allow: 'GET, HEAD' });
    const url = new URL(request.url);
    let target: ReturnType<typeof parseObjectResourcePath>;
    try { target = parseObjectResourcePath(url.pathname); } catch { target = null; }
    if (!target) return error('not_found', 404);
    const { slug, id, part } = target;
    if (slug === 'pdf-catalog') {
      url.pathname = url.pathname.replace('/connectors/pdf-catalog/', '/connectors/pdf-extractor/');
      return Response.redirect(url.href, 301);
    }
    const json = target.format === 'json';
    if (part !== undefined && !PART_PATTERN.test(part)) return error('not_found', 404);
    if (id.length > 1000) return error('not_found', 404);
    let shards = shardCounts.get(slug);
    if (shards === undefined) {
      // A missing shards.json means the default count; any other failure is transient
      // and must not be remembered, or a large connector would 404 until recycled.
      try {
        const r = await env.ASSETS.fetch(new URL(shardManifestPath(slug), url));
        if (!r.ok && r.status !== 404) return error('data_unavailable', 503);
        const n = r.ok ? Number((await r.json() as { shards?: unknown }).shards) : OBJECT_SHARDS;
        if (!(Number.isInteger(n) && n >= 1 && n <= 4096)) return error('data_unavailable', 503);
        shards = n;
      } catch { return error('data_unavailable', 503); }
      if (shardCounts.size >= 1024) shardCounts.clear();
      shardCounts.set(slug, shards);
    }
    const path = objectAssetPath(slug, id, shards);
    let data = cache.get(path)?.data;
    if (data) { const cached = cache.get(path)!; cache.delete(path); cache.set(path, cached); }
    else {
      let load = pending.get(path);
      if (!load) {
        load = (async () => {
          const response = await env.ASSETS.fetch(new URL(path, url));
          if (response.status === 404) throw new Error('not_found');
          if (!response.ok) throw new Error('data_unavailable');
          const text = await response.text();
          const data = JSON.parse(text) as ObjectBundle;
          if (data.schemaVersion !== 1 || data.connector !== slug || !data.documents || typeof data.documents !== 'object') throw new Error('data_unavailable');
          const bytes = new TextEncoder().encode(text).byteLength;
          if (bytes <= 4 * 1024 * 1024) {
            while (cache.size && (retained + bytes > 4 * 1024 * 1024 || cache.size >= 8)) {
              const oldest = cache.keys().next().value!;
              retained -= cache.get(oldest)!.bytes;
              cache.delete(oldest);
            }
            cache.set(path, { data, bytes }); retained += bytes;
          }
          return data;
        })().finally(() => pending.delete(path));
        pending.set(path, load);
      }
      try { data = await load; }
      catch (e) { return error(e instanceof Error && e.message === 'not_found' ? 'not_found' : 'data_unavailable', e instanceof Error && e.message === 'not_found' ? 404 : 503); }
    }
    const doc = Object.hasOwn(data.documents, id) ? data.documents[id] : null;
    if (!doc) return error('not_found', 404);
    if (typeof doc.json !== 'string') return error('data_unavailable', 503);
    let body: string | null;
    try { body = json ? doc.json : part ? objectResourcePart(JSON.parse(doc.json), part) : objectResourceMarkdown(JSON.parse(doc.json)); }
    catch { return error('data_unavailable', 503); }
    if (body === null) return error('not_found', 404);
    const links = json ? {} : { Link: `<${url.origin}/products/orchard/api/v1/connectors/${slug}/objects/${id}.json>; rel="alternate"; type="application/json"` };
    return respond(body, json ? 'application/json' : 'text/markdown', 200, links);
  };
}
export const onRequestObjectResource = createObjectHandler();
