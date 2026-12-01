import type { APIRoute } from 'astro';
import { workers } from '../../../data/vgi-workers';
import { objectsFor, objectExport, machineResponse } from '../../../lib/orchard/agent-docs';
import { objectShard, OBJECT_SHARDS } from '../../../lib/orchard/object-resources';
export const getStaticPaths = () => workers.flatMap(w => Array.from({ length: OBJECT_SHARDS }, (_, shard) => ({ params: { slug: w.slug, shard: String(shard) } })));
export const GET: APIRoute = ({ params }) => {
  const w = workers.find(w => w.slug === params.slug)!;
  return machineResponse({ schemaVersion: 1, connector: w.slug, documents: Object.fromEntries(
    objectsFor(w).filter(o => objectShard(o.id) === Number(params.shard)).map(o => [o.id, {
      json: JSON.stringify(objectExport(w, o)),
    }]),
  ) });
};
