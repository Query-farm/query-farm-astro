import { machineResponse, agentGuideMarkdown } from '../../../../lib/orchard/agent-docs';
export const GET = () => machineResponse(agentGuideMarkdown(), 'markdown');
