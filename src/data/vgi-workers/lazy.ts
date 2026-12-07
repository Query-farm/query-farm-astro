// Very large catalogs don't inline every catalog-explorer row body into the
// worker page (megabytes of argument docs). Instead the bodies are rendered into
// static per-schema chunk fragments — one file holds up to CHUNK_SIZE row bodies
// of one schema — and CatalogExplorer fetches a chunk the first time any row in
// it opens. One file per object would cost a file per row against Cloudflare
// Pages' 20,000-file limit (vgi-aws alone has ~10,850 objects). See
// CatalogExplorer.astro and pages/products/orchard/connectors/[slug]/chunks/[chunk].astro.
import { groupOverloads, type Worker } from './index';
import type { WorkerFunction, WorkerTable } from './schema';

export const LAZY_OVER = 200;
export const CHUNK_SIZE = 100;
// CatalogExplorer's FN_GROUPS order; unknown kinds sort last (its 'other' group).
const FN_KIND_ORDER = ['scalar', 'table', 'aggregate', 'table_in_out', 'macro', 'table_macro'];

export const objectCount = (w: Worker) =>
  w.schemas.reduce((n, s) => n + s.tables.length + groupOverloads(s.functions).size, 0);

export const lazyCatalog = (w: Worker) => objectCount(w) > LAZY_OVER;

/** The explorer id for a schema — site search lands here for very large catalogs. */
export const schemaAnchor = (schema: string) => `schema-${schema}`.toLowerCase().replace(/[^a-z0-9_-]+/g, '-');

/** The explorer row id for an object — the same anchor search results deep-link to. */
export const objectAnchor = (schema: string, name: string) => `obj-${schema}-${name}`.toLowerCase().replace(/[^a-z0-9_-]+/g, '-');

export type ChunkObject =
  | { anchor: string; table: WorkerTable; group?: undefined }
  | { anchor: string; group: WorkerFunction[]; table?: undefined };

export interface LazyChunk {
  id: string;
  schema: string;
  objects: ChunkObject[];
}

const chunkCache = new WeakMap<Worker, { chunks: LazyChunk[]; byAnchor: Map<string, string> }>();

function build(w: Worker) {
  let hit = chunkCache.get(w);
  if (hit) return hit;
  const chunks: LazyChunk[] = [];
  const byAnchor = new Map<string, string>();
  const usedIds = new Set<string>();
  w.schemas.forEach((s, si) => {
    // The explorer's display order (tables, views, then function kind groups,
    // alphabetical within each), so neighbouring rows share a chunk.
    const byName = (a: string, b: string) => a.localeCompare(b, 'en', { sensitivity: 'base', numeric: true });
    const kindRank = (k: string) => { const i = FN_KIND_ORDER.indexOf(k); return i < 0 ? FN_KIND_ORDER.length : i; };
    const objects: ChunkObject[] = [
      ...s.tables.filter(t => t.kind !== 'view').sort((a, b) => byName(a.name, b.name)),
      ...s.tables.filter(t => t.kind === 'view').sort((a, b) => byName(a.name, b.name)),
    ].map(t => ({ anchor: objectAnchor(s.name, t.name), table: t }) as ChunkObject).concat(
      [...groupOverloads(s.functions)]
        .sort(([a, ga], [b, gb]) => kindRank(ga[0].kind) - kindRank(gb[0].kind) || byName(a, b))
        .map(([fname, group]) => ({ anchor: objectAnchor(s.name, fname), group })),
    );
    if (!objects.length) return;
    // Readable, unique id per schema; two schema names can normalise alike.
    let base = s.name.toLowerCase().replace(/[^a-z0-9_-]+/g, '-') || 'schema';
    if (usedIds.has(base)) base = `${base}-s${si}`;
    usedIds.add(base);
    for (let i = 0; i < objects.length; i += CHUNK_SIZE) {
      const id = `${base}-${i / CHUNK_SIZE}`;
      const part = objects.slice(i, i + CHUNK_SIZE);
      for (const o of part) if (!byAnchor.has(o.anchor)) byAnchor.set(o.anchor, id);
      chunks.push({ id, schema: s.name, objects: part });
    }
  });
  hit = { chunks, byAnchor };
  chunkCache.set(w, hit);
  return hit;
}

/** Every chunk fragment a lazy worker emits. */
export const lazyChunks = (w: Worker) => build(w).chunks;

/** URL of the chunk fragment that holds this object's row body. */
export const objectChunkUrl = (w: Worker, anchor: string) =>
  `/products/orchard/connectors/${w.slug}/chunks/${build(w).byAnchor.get(anchor)}/`;
