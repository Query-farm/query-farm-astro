import { machineResponse, orchardLlms } from '../../../lib/orchard/agent-docs';
export const GET = () => machineResponse(orchardLlms(), 'text');
