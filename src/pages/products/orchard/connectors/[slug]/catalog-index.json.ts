// Object names the catalog explorer filters on when a connector's rows are
// fetched per schema (deferredRows in src/data/vgi-workers/lazy.ts).
import type { APIRoute } from 'astro';
import { workers, type Worker } from '../../../../../data/vgi-workers';
import { catalogIndex, deferredRows } from '../../../../../data/vgi-workers/lazy';

export function getStaticPaths() {
  return workers.filter(deferredRows).map(w => ({ params: { slug: w.slug }, props: { w } }));
}

export const GET: APIRoute = ({ props }) =>
  new Response(JSON.stringify(catalogIndex((props as { w: Worker }).w)), {
    headers: { 'Content-Type': 'application/json' },
  });
