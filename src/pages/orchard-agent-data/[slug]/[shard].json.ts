import type { APIRoute } from 'astro';
import { workers } from '../../../data/vgi-workers';
import { machineResponse } from '../../../lib/orchard/agent-docs';
import { workerShards } from '../../../lib/orchard/object-shards';
export const getStaticPaths = () => workers.flatMap(w => Array.from({ length: workerShards(w).shards }, (_, shard) => ({ params: { slug: w.slug, shard: String(shard) } })));
export const GET: APIRoute = ({ params }) => {
  const w = workers.find(w => w.slug === params.slug)!;
  return machineResponse({ schemaVersion: 1, connector: w.slug, documents: Object.fromEntries(workerShards(w).byShard.get(Number(params.shard)) ?? []) });
};
