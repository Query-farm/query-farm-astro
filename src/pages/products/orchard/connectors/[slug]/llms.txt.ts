import type { APIRoute } from 'astro';
import { workers } from '../../../../../data/vgi-workers';
import { machineResponse, connectorLlms } from '../../../../../lib/orchard/agent-docs';
export const getStaticPaths = () => workers.map(w => ({ params: { slug: w.slug } }));
export const GET: APIRoute = ({ params }) => machineResponse(connectorLlms(workers.find(w => w.slug === params.slug)!), 'text');
