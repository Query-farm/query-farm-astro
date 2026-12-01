import { objectResourceMarkdown } from './object-markdown';

export const OBJECT_SHARDS = 4;
export function objectShard(id: string) {
  let hash = 2166136261;
  for (const char of id) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  return (hash >>> 0) % OBJECT_SHARDS;
}
export const objectAssetPath = (slug: string, id: string) => `/orchard-agent-data/${slug}/${objectShard(id)}.json`;
export interface ObjectBundle { schemaVersion: 1; connector: string; documents: Record<string, { json: string }> }
interface Context { request: Request; env: { ASSETS: { fetch(url: URL): Promise<Response> } } }

export function createObjectHandler() {
  // Bound retained text by bytes and entries. Oversized shards are served once.
  const cache = new Map<string, { data: ObjectBundle; bytes: number }>();
  const pending = new Map<string, Promise<ObjectBundle>>();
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
    const json = url.pathname.match(/^\/products\/orchard\/api\/v1\/connectors\/([a-z0-9-]+)\/objects\/([A-Za-z0-9_.-]+)\.json$/);
    const markdown = url.pathname.match(/^\/products\/orchard\/connectors\/([a-z0-9-]+)\/objects\/([A-Za-z0-9_.-]+)\.md$/);
    const match = json ?? markdown;
    if (!match) return error('not_found', 404);
    const [, slug, id] = match;
    if (id.length > 1000) return error('not_found', 404);
    const path = objectAssetPath(slug, id);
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
    try { return respond(json ? doc.json : objectResourceMarkdown(JSON.parse(doc.json)), json ? 'application/json' : 'text/markdown'); }
    catch { return error('data_unavailable', 503); }
  };
}
export const onRequestObjectResource = createObjectHandler();
