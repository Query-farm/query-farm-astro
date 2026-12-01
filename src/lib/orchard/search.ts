import type { SearchResult } from 'minisearch';
import { connectorLinks, objectLinks } from './agent-links';
import { LIMITS, normalize, queryTerms, SEARCH_ASSET_PATH, SEARCH_PATH, loadIndex, type LoadedIndex } from './search-index';

class SearchError extends Error {
  constructor(public code: string, message: string, public status = 400) { super(message); }
}

interface SearchRequest {
  query: string;
  terms: string[];
  kind: 'connector' | 'object';
  connector: string | null;
  limit: number;
  cursor: string | null;
}

function parseRequest(url: URL): SearchRequest {
  const allowed = new Set(['q', 'kind', 'connector', 'limit', 'cursor']);
  for (const key of url.searchParams.keys()) {
    if (!allowed.has(key) || url.searchParams.getAll(key).length !== 1) {
      throw new SearchError('invalid_parameter', `Unknown or repeated parameter: ${key.slice(0, 40)}`);
    }
  }
  const raw = url.searchParams.get('q') ?? '';
  if (Array.from(raw).length > LIMITS.queryCharacters) throw new SearchError('invalid_query', `q must be at most ${LIMITS.queryCharacters} characters.`);
  const query = raw.trim();
  const terms = queryTerms(query);
  if (!terms.length || terms.length > LIMITS.queryTerms) throw new SearchError('invalid_query', `q must contain 1–${LIMITS.queryTerms} searchable terms.`);
  const kind = url.searchParams.get('kind') ?? 'connector';
  if (kind !== 'connector' && kind !== 'object') throw new SearchError('invalid_kind', 'kind must be connector or object.');
  const connector = url.searchParams.get('connector');
  if (connector !== null && !/^[a-z0-9-]{1,100}$/.test(connector)) throw new SearchError('invalid_connector', 'connector must be a connector slug.');
  const rawLimit = url.searchParams.get('limit') ?? String(LIMITS.defaultResults);
  if (!/^\d{1,2}$/.test(rawLimit) || Number(rawLimit) < 1 || Number(rawLimit) > LIMITS.maxResults) {
    throw new SearchError('invalid_limit', `limit must be an integer from 1 to ${LIMITS.maxResults}.`);
  }
  const cursor = url.searchParams.get('cursor');
  if (cursor !== null && (!cursor.length || cursor.length > 2048)) throw new SearchError('invalid_cursor', 'Invalid cursor.');
  return { query, terms, kind, connector, limit: Number(rawLimit), cursor };
}

const requestKey = (r: SearchRequest) => JSON.stringify([normalize(r.query), r.kind, r.connector, r.limit]);
function encodeCursor(value: unknown) {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}
function readCursor(r: SearchRequest, data: LoadedIndex) {
  if (!r.cursor) return 0;
  let cursor;
  try {
    if (!/^[A-Za-z0-9_-]+$/.test(r.cursor)) throw new Error();
    const bytes = Uint8Array.from(atob(r.cursor.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0));
    cursor = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
    if (!Array.isArray(cursor) || cursor.length !== 3 || typeof cursor[0] !== 'string' || typeof cursor[1] !== 'string'
      || !Number.isSafeInteger(cursor[2]) || cursor[2] < 1 || cursor[2] > data.index.documentCount) throw new Error();
  } catch { throw new SearchError('invalid_cursor', 'Invalid cursor.'); }
  if (cursor[0] !== data.indexVersion) throw new SearchError('stale_cursor', 'The catalog changed. Restart the search without cursor.', 409);
  if (cursor[1] !== requestKey(r)) throw new SearchError('cursor_mismatch', 'Reuse the same q, kind, connector and limit with this cursor.');
  return cursor[2] as number;
}

function rankedHits(r: SearchRequest, data: LoadedIndex) {
  const options = {
    filter: (hit: SearchResult) => (!r.connector || hit.connector === r.connector) && (r.kind !== 'object' || hit.kind === 'object'),
  };
  const search = r.terms.join(' ');
  let hits = data.index.search(search, options);
  let matchMode: 'exact_or_prefix' | 'typo' = 'exact_or_prefix';
  if (!hits.length) {
    // Two edits admit adjacent transpositions; short tokens never get fuzzy matching.
    hits = data.index.search(search, { ...options, prefix: false, fuzzy: term => term.length >= 6 ? 2 : term.length >= 5 ? 1 : false });
    matchMode = 'typo';
  }
  const query = normalize(r.query);
  const scored = hits.map(hit => ({ hit, tier: hit.exactNames.includes(query) ? 2 : hit.exactAliases.includes(query) ? 1 : 0 }));
  scored.sort((a, b) => b.tier - a.tier || b.hit.score - a.hit.score || (a.hit.id < b.hit.id ? -1 : a.hit.id > b.hit.id ? 1 : 0));
  // Use the strongest match, never a sum that rewards enormous catalogs.
  const seen = new Set<string>();
  return { matchMode, hits: scored.filter(({ hit }) => {
    if (r.kind === 'object') return true;
    if (seen.has(hit.connector)) return false;
    seen.add(hit.connector);
    return true;
  }).map(({ hit }) => hit) };
}

function result(hit: SearchResult, data: LoadedIndex, kind: SearchRequest['kind']) {
  const matchedFields = [...new Set(Object.values(hit.match).flat())].sort();
  const links = hit.objectId ? objectLinks(hit.connector, hit.objectId, new URL(hit.url).hash.slice(1)) : undefined;
  if (kind === 'connector') {
    const connector = data.connectors.get(hit.connector)!;
    return { ...connector, links: connectorLinks(hit.connector), matchedFields, ...(hit.kind === 'object' ? {
      match: { title: hit.title, objectType: hit.objectType, url: hit.url, links, matchedFields },
    } : {}) };
  }
  return { id: hit.id, kind: 'object', connector: hit.connector, title: hit.title, schema: hit.schema,
    objectType: hit.objectType, description: hit.description, url: hit.url, links, matchedFields };
}

export function search(r: SearchRequest, data: LoadedIndex) {
  if (r.connector && !data.connectors.has(r.connector)) throw new SearchError('unknown_connector', 'Unknown connector slug.');
  const offset = readCursor(r, data);
  const { hits, matchMode } = rankedHits(r, data);
  if (offset && offset >= hits.length) throw new SearchError('invalid_cursor', 'Cursor is outside these search results.');
  const results = hits.slice(offset, offset + r.limit).map(hit => result(hit, data, r.kind));
  const envelope = () => {
    const hasMore = offset + results.length < hits.length;
    const nextCursor = hasMore ? encodeCursor([data.indexVersion, requestKey(r), offset + results.length]) : null;
    const params = new URLSearchParams({ q: r.query, kind: r.kind, limit: String(r.limit) });
    if (r.connector) params.set('connector', r.connector);
    if (nextCursor) params.set('cursor', nextCursor);
    return { schemaVersion: 1, indexVersion: data.indexVersion, generatedAt: data.generatedAt,
      query: r.query, kind: r.kind, connector: r.connector, limit: r.limit, matchMode,
      total: hits.length, returned: results.length, hasMore, nextCursor,
      next: nextCursor ? `${SEARCH_PATH}?${params}` : null, results };
  };
  let body = JSON.stringify(envelope());
  while (new TextEncoder().encode(body).byteLength > LIMITS.responseBytes && results.length) {
    results.pop();
    body = JSON.stringify(envelope());
  }
  if (hits.length && !results.length) throw new Error('Search result exceeds response budget');
  return body;
}

interface Context { request: Request; env: { ASSETS: { fetch(input: URL): Promise<Response> } } }

/** One pending load per isolate; failed fetches AND failed validation can retry. */
export function createSearchHandler() {
  let pending: Promise<LoadedIndex> | undefined;
  return async ({ request, env }: Context): Promise<Response> => {
    const respond = (body: string, status: number, extra: Record<string, string> = {}) => new Response(request.method === 'HEAD' ? null : body, {
      status, headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Signal': 'search=yes, ai-input=yes, ai-train=no',
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': status === 200 ? 'public, max-age=60, s-maxage=300' : 'no-store',
        ...extra,
      },
    });
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return respond(JSON.stringify({ error: { code: 'method_not_allowed', message: 'Use GET or HEAD.' } }), 405, { Allow: 'GET, HEAD' });
    }
    try {
      const url = new URL(request.url);
      if (url.pathname !== SEARCH_PATH) throw new SearchError('not_found', 'Unknown search resource.', 404);
      const r = parseRequest(url);
      pending ??= (async () => {
        const response = await env.ASSETS.fetch(new URL(SEARCH_ASSET_PATH, request.url));
        if (!response.ok) throw new Error('Search asset unavailable');
        return loadIndex(await response.json());
      })().catch(error => { pending = undefined; throw error; });
      let data: LoadedIndex;
      try { data = await pending; }
      catch { throw new SearchError('data_unavailable', 'Search is temporarily unavailable. Retry shortly.', 503); }
      return respond(search(r, data), 200);
    } catch (error) {
      if (error instanceof SearchError) return respond(JSON.stringify({ error: { code: error.code, message: error.message } }), error.status,
        error.status === 503 ? { 'Retry-After': '5' } : {});
      console.error('Orchard search failed', error);
      return respond(JSON.stringify({ error: { code: 'internal_error', message: 'Search failed.' } }), 500);
    }
  };
}

export const onRequestSearch = createSearchHandler();
