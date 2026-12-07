// How many object shards this connector's documents are split into; read by the
// object handler (lib/orchard/object-resources.ts) before it picks a shard. Only
// written for connectors above the default OBJECT_SHARDS; a missing file means the default.
import type { APIRoute } from 'astro';
import { workers } from '../../../data/vgi-workers';
import { machineResponse } from '../../../lib/orchard/agent-docs';
import { workerShards } from '../../../lib/orchard/object-shards';
import { OBJECT_SHARDS } from '../../../lib/orchard/object-resources';
export const getStaticPaths = () => workers.filter(w => workerShards(w).shards > OBJECT_SHARDS).map(w => ({ params: { slug: w.slug } }));
export const GET: APIRoute = ({ params }) => {
  const w = workers.find(w => w.slug === params.slug)!;
  return machineResponse({ schemaVersion: 1, connector: w.slug, shards: workerShards(w).shards });
};
