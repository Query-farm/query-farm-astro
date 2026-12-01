import type { APIRoute } from 'astro';
import { workers } from '../../../../../data/vgi-workers';
import { machineResponse, connectorMarkdown } from '../../../../../lib/orchard/agent-docs';
export const getStaticPaths = () => workers.map(w => ({ params: { slug: w.slug } }));
export const GET: APIRoute = ({ params }) => machineResponse(connectorMarkdown(workers.find(w => w.slug === params.slug)!), 'markdown');
