import type { APIRoute } from 'astro';
import { workers } from '../../../../../data/vgi-workers';
import { agentResourceSchema } from '../../../../../lib/orchard/agent-schema';
import { connectorExport, directoryExport, objectsFor, objectIndex, OBJECT_PAGE_SIZE, machineResponse } from '../../../../../lib/orchard/agent-docs';

export function getStaticPaths() {
  const paths: { params: { resource: string }; props: { type: string; slug?: string; id?: string; page?: number } }[] = [
    { params: { resource: 'connectors.json' }, props: { type: 'directory' } },
    { params: { resource: 'resource.schema.json' }, props: { type: 'schema' } },
  ];
  for (const w of workers) {
    const prefix = `connectors/${w.slug}`;
    paths.push({ params: { resource: `${prefix}.json` }, props: { type: 'connector', slug: w.slug } });
    const objects = objectsFor(w);
    for (let page = 1; page <= Math.max(1, Math.ceil(objects.length / OBJECT_PAGE_SIZE)); page++) {
      paths.push({ params: { resource: page === 1 ? `${prefix}/objects.json` : `${prefix}/objects/page/${page}.json` }, props: { type: 'index', slug: w.slug, page } });
    }
  }
  return paths;
}

export const GET: APIRoute = ({ props }) => {
  if (props.type === 'schema') return machineResponse(agentResourceSchema);
  if (props.type === 'directory') return machineResponse(directoryExport());
  const w = workers.find(w => w.slug === props.slug)!;
  if (props.type === 'connector') return machineResponse(connectorExport(w));
  if (props.type === 'index') return machineResponse(objectIndex(w, props.page));
  return new Response(null, { status: 404 });
};
