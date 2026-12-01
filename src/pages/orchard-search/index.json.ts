import { workers, generatedAt } from '../../data/vgi-workers';
import { searchAliases } from '../../data/vgi-workers/taxonomy.mjs';
import showcases from '../../data/vgi-workers/showcase.json';
import { buildSearchAsset } from '../../lib/orchard/search-build';

export function GET() {
  return new Response(JSON.stringify(buildSearchAsset(workers, generatedAt, searchAliases, showcases)), {
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'X-Robots-Tag': 'noindex' },
  });
}
