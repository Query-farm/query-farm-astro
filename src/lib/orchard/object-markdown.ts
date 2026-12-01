export function markdownCode(value: unknown, language = 'json') {
  const content = typeof value === 'string' ? value : JSON.stringify(value, null, 2);
  const fence = '`'.repeat(Math.max(3, ...Array.from(content.matchAll(/`+/g), m => m[0].length + 1)));
  return `${fence}${language}\n${content}\n${fence}`;
}

export interface ObjectReference {
  connector: string;
  connectorName: string;
  repository: string;
  generatedAt: string;
  runtime: { engineVersion: string; protocolVersion: string };
  release: { tag: string } | null;
  object: { qualifiedName: string; kind: string; description: string; declaration: unknown };
  links: { json: string; connector: string; connectorMarkdown?: string };
  interpretation: string;
}

/** One rendering for build checks and edge requests; only the JSON is stored. */
export function objectResourceMarkdown(doc: ObjectReference) {
  return [`# ${doc.connectorName}: ${doc.object.qualifiedName}`, '', `Kind: ${doc.object.kind}.`, '', doc.object.description, '',
    `[JSON alternative](${doc.links.json}) contains the same declaration; choose one format. [Connector setup](${doc.links.connectorMarkdown ?? doc.links.connector}) is only needed if you have not already read it.`, '',
    `Runtime: ${doc.runtime.engineVersion}; VGI protocol ${doc.runtime.protocolVersion}; connector release: ${doc.release?.tag ?? 'unknown'}.`, '',
    '## Exact catalog declaration', '', markdownCode(doc.object.declaration), '', '## Interpretation', '', doc.interpretation, '',
    `Metadata generated: ${doc.generatedAt}. Source: ${doc.repository}.`, ''].join('\n');
}
