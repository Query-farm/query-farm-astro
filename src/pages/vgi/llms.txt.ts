import { getCollection } from 'astro:content';
import agentTutorials from '../../data/agent-tutorials.json';
import { CONCEPTS, LANGUAGES } from '../../lib/vgi-docs';
import { queryFarmSetupSql } from '../../data/query-farm-repository';
import { ORCHARD_RUNTIME } from '../../lib/orchard/runtime';

const origin = 'https://query.farm';

function description(value: unknown) {
  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '';
}

export async function GET() {
  const docs = (await getCollection('docs'))
    .filter(entry => entry.id === 'vgi/docs' || entry.id.startsWith('vgi/docs/'));
  const byId = new Map(docs.map(entry => [entry.id, entry]));
  const sections = [CONCEPTS, ...LANGUAGES];
  const lines = [
    '# VGI documentation', '',
    '> Protocol concepts and implementation documentation for building Vector Gateway Interface workers and clients.', '',
    `- [VGI overview](${origin}/vgi/)`,
    `- [Documentation home](${origin}/vgi/docs/)`, '',
    '## Build with a coding agent', '',
    'For a new worker, ask the developer to choose Python, TypeScript, Go, Rust, Java, or C# unless they already specified a language. Preserve the language of existing projects.', '',
    `- [Agent quickstart](${origin}/vgi/build-with-an-agent/): Install the portable skill, choose a language, and build and test a worker locally.`,
    ...Object.entries(agentTutorials).map(([slug, lesson]) => `- [${lesson.title}](${origin}/tutorials/${slug}/) — ${lesson.question}`),
    `- [Worked photo-catalog example](${origin}/vgi/photo-catalog-with-an-agent/): Follow a tested two-turn conversation, download the sample inputs or generated worker, and reproduce the SQL results.`,
    '- [VGI skills](https://github.com/Query-farm/vgi-skills): Versioned language recipes, SQL verification helpers, packaging, and fresh-session evaluations.',
    `- [Test a Python worker](${origin}/vgi/docs/python/how-to/testing/)`,
    `- [Test a TypeScript worker](${origin}/vgi/docs/typescript/how-to/testing/)`,
    `Use published SDK versions and matching release examples. For Orchard connectors, use DuckDB or Haybarn ${ORCHARD_RUNTIME.engineVersion} with VGI protocol ${ORCHARD_RUNTIME.protocolVersion}. In stock DuckDB 2.0.1 or later, run: ${queryFarmSetupSql('vgi').replaceAll('\n', ' ')} In later sessions, LOAD vgi FROM query.farm. Follow the installed skill's own verification instructions when building a worker.`,
    `- [Use existing Orchard connectors with an agent](${origin}/products/orchard/llms.txt): Discover released connectors and read their setup and exact SQL declarations.`, '',
  ];

  for (const section of sections) {
    lines.push(`## ${section.name}`, '', section.blurb, '');
    const starter = 'starter' in section && typeof section.starter === 'string' ? section.starter : '';
    if (starter) {
      lines.push(`- [${section.name} starter template](${starter}): GitHub template repository with a tested worker, CI, Docker, signed releases and AGENTS.md; create a project with \`gh repo create <name> --template ${starter.replace('https://github.com/', '')}\` then \`make init NAME=<name>\``);
    }
    const prefix = `vgi/docs/${section.slug}`;
    const entries = docs
      .filter(entry => entry.id === prefix || entry.id.startsWith(`${prefix}/`))
      .sort((a, b) => a.id === prefix ? -1 : b.id === prefix ? 1 : a.id.localeCompare(b.id));
    for (const entry of entries) {
      const title = description(entry.data.title) || entry.id.split('/').at(-1)!;
      const summary = description(entry.data.description);
      lines.push(`- [${title}](${origin}/${entry.id}/)${summary ? `: ${summary}` : ''}`);
    }
    lines.push('');
  }

  const root = byId.get('vgi/docs');
  if (root) lines.splice(6, 0, `- [${description(root.data.title) || 'VGI documentation'}](${origin}/vgi/docs/): ${description(root.data.description)}`, '');

  return new Response(lines.join('\n'), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}
