import { machineResponse, orchardMarkdown } from '../../../lib/orchard/agent-docs';
export const GET = () => machineResponse(orchardMarkdown(), 'markdown');
