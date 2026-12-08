import type { APIRoute } from 'astro';
import { workers } from '../../../../../data/vgi-workers';
import { machineResponse, objectListPages, schemaIndexPages } from '../../../../../lib/orchard/agent-docs';
// objects.md, objects-2.md, …: every SQL object linked to its compact reference.
// schemas.md, schemas-2.md, …: a schema index, only for connectors with many schemas.
export function getStaticPaths() {
  return workers.flatMap(w => [
    ...objectListPages(w).map((body, i) => ({ params: { slug: w.slug, list: i === 0 ? 'objects' : `objects-${i + 1}` }, props: { body } })),
    ...schemaIndexPages(w).map((body, i) => ({ params: { slug: w.slug, list: i === 0 ? 'schemas' : `schemas-${i + 1}` }, props: { body } })),
  ]);
}
export const GET: APIRoute = ({ props }) => machineResponse(props.body, 'markdown');
