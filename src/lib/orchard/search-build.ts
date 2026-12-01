// Build time only. The Pages Function imports search-index.ts, never the catalog.
import { createHash } from 'node:crypto';
import type { Worker } from '../../data/vgi-workers';
import { anchorFor } from './catalog-links';
import { objectResourceId } from './agent-links';
import { clip, createIndex, LIMITS, normalize, SEARCH_REVISION, type SearchAsset, type SearchDocument } from './search-index';

export function buildSearchAsset(workers: Worker[], generatedAt: string, aliases: Record<string, string[]>, showcases: Record<string, unknown>): SearchAsset {
  const documents: SearchDocument[] = [];
  for (const w of workers) {
    const url = `https://query.farm/products/orchard/connectors/${w.slug}/`;
    const parent = `${w.slug} ${w.name} ${w.catalog}`;
    const base = {
      connector: w.slug, parent, aliases: '', tasks: '', examples: '', fields: '',
      exactAliases: [] as string[],
    };
    documents.push({
      ...base, id: `connector:${w.slug}`, kind: 'connector', title: w.name, url,
      description: clip(w.blurb, LIMITS.descriptionCharacters),
      name: `${w.slug} ${w.name} ${w.repo} ${w.displayTitle}`,
      exactNames: [w.slug, w.name, w.repo, w.catalog].map(normalize),
      exactAliases: (aliases[w.slug] ?? []).map(normalize),
      aliases: [...(aliases[w.slug] ?? []), ...w.keywords, ...w.topics, ...w.categories].join(' '),
      text: [w.blurb, w.summary].filter(Boolean).join(' '),
      tasks: w.agent_tasks.join(' '),
      examples: [...w.example_queries.map(e => [e.title, e.description, e.sql].filter(Boolean).join(' ')), JSON.stringify(showcases[w.slug] ?? '')].join(' '),
    });
    const object = (schema: string, name: string, objectType: string, comment: string, fields: string, examples = '') => {
      documents.push({
        ...base, id: `object:${w.slug}:${schema}:${objectType}:${name}`, kind: 'object',
        title: name, schema, objectType, objectId: objectResourceId(schema, objectType, name), name: `${name} ${schema}.${name}`, fields, examples,
        text: comment, description: clip(comment, LIMITS.descriptionCharacters),
        exactNames: [name, `${schema}.${name}`, `${w.catalog}.${schema}.${name}`].map(normalize),
        url: `${url}#${anchorFor(schema, name)}`,
      });
    };
    for (const schema of w.schemas) {
      for (const t of schema.tables) {
        object(schema.name, t.name, t.kind, t.comment ?? '', t.columns.map(c => `${c.name} ${c.type ?? ''} ${c.comment ?? ''}`).join(' '));
      }
      // Preserve table/function name collisions, and group overloads of the same kind.
      const groups = new Map<string, typeof schema.functions>();
      for (const f of schema.functions) {
        const key = `${f.kind}:${f.name}`;
        const group = groups.get(key) ?? [];
        group.push(f);
        groups.set(key, group);
      }
      for (const group of groups.values()) {
        const f = group[0];
        object(schema.name, f.name, `${f.kind}_function`, group.map(g => g.comment ?? '').join(' '),
          group.flatMap(g => [
            ...g.arguments.map(a => `${a.name ?? ''} ${a.type ?? ''} ${a.description ?? ''}`),
            ...g.result_columns.map(c => `${c.name ?? ''} ${c.type ?? ''} ${c.description ?? ''}`),
          ]).join(' '), group.flatMap(g => g.examples).join(' '));
      }
    }
    for (const s of w.settings) {
      documents.push({ ...base, id: `setting:${w.slug}:${s.name}`, kind: 'object', title: s.name,
        objectType: 'setting', objectId: objectResourceId('', 'setting', s.name), name: s.name, exactNames: [normalize(s.name)],
        description: clip(s.description ?? '', LIMITS.descriptionCharacters), text: s.description ?? '',
        fields: s.type ?? '', url: `${url}#setting-${s.name}` });
    }
    for (const f of w.copyFormats) {
      documents.push({ ...base, id: `copy:${w.slug}:${f.name}`, kind: 'object', title: f.format,
        objectType: 'copy_format', objectId: objectResourceId('', 'copy_format', f.name), name: `${f.name} ${f.format}`, exactNames: [f.name, f.format].map(normalize),
        description: clip(f.summary, LIMITS.descriptionCharacters), text: `${f.title} ${f.summary}`,
        aliases: [f.reads ? 'COPY FROM import read' : '', f.writes ? 'COPY TO export write' : ''].join(' '),
        fields: f.options.map(o => `${o.name} ${o.type} ${o.description}`).join(' '),
        examples: f.examples.map(e => `${e.description} ${e.sql}`).join(' '), url: `${url}#${f.anchor}` });
    }
  }
  documents.sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  const index = createIndex(documents).toJSON();
  return {
    schemaVersion: 1, revision: SEARCH_REVISION, generatedAt,
    indexVersion: createHash('sha256').update(JSON.stringify([SEARCH_REVISION, index])).digest('hex'),
    connectors: documents.filter(d => d.kind === 'connector').map(({ id, kind, connector, title, description, url }) => ({ id, kind, connector, title, description, url })),
    index,
  };
}
