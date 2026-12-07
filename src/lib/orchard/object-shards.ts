// Build-time sharding of a connector's object documents (see object-resources.ts):
// serialise each worker's documents once, size the shard count from their bytes, and
// group them by shard for pages/orchard-agent-data/[slug]/{[shard],shards}.json.ts.
import type { Worker } from '../../data/vgi-workers';
import { objectsFor, objectExport } from './agent-docs';
import { objectShard, shardCountFor } from './object-resources';

const memo = new Map<string, { shards: number; byShard: Map<number, [string, { json: string }][]> }>();

export function workerShards(w: Worker) {
  let hit = memo.get(w.slug);
  if (hit) return hit;
  const docs = objectsFor(w).map(o => [o.id, { json: JSON.stringify(objectExport(w, o)) }] as [string, { json: string }]);
  // Shard files are JSON objects of id → {json}, so their size is close to the sum of
  // the serialised documents (escaped once more), plus keys.
  const bytes = docs.reduce((n, [id, d]) => n + id.length + JSON.stringify(d.json).length + 16, 0);
  const shards = shardCountFor(bytes);
  const byShard = new Map<number, [string, { json: string }][]>();
  for (let i = 0; i < shards; i++) byShard.set(i, []);
  for (const doc of docs) byShard.get(objectShard(doc[0], shards))!.push(doc);
  hit = { shards, byShard };
  memo.set(w.slug, hit);
  return hit;
}
