import type { Worker, CopyFormat } from '../../data/vgi-workers';
import type { WorkerFunction, WorkerTable } from '../../data/vgi-workers/schema';
import { anchorFor } from './catalog-links';
import { objectResourceId, objectLinks } from './agent-links';

export interface AgentObject {
  id: string;
  name: string;
  schema: string;
  kind: string;
  description: string;
  anchor: string;
  links: ReturnType<typeof objectLinks>;
  declaration: { table?: WorkerTable; overloads?: WorkerFunction[]; setting?: Worker['settings'][number]; copyFormat?: CopyFormat };
}

/** Navigation hints for fully qualified references, not a SQL validity check. */
export function objectsInExample(catalog: string, objects: AgentObject[], sql: string) {
  const code = sql.replace(/--[^\n]*|\/\*[\s\S]*?\*\/|\$([a-z_]\w*)?\$[\s\S]*?\$\1\$|'(?:''|\\.|[^'])*'/gi, ' ');
  const identifier = '"(?:[^"]|"")*"|[a-z_][a-z0-9_$]*';
  const references = new RegExp(`(?<![\\w$])(${identifier})\\s*\\.\\s*(${identifier})\\s*\\.\\s*(${identifier})(\\s*\\()?`, 'gi');
  const unquote = (name: string) => name.startsWith('"') ? name.slice(1, -1).replaceAll('""', '"').toLowerCase() : name.toLowerCase();
  const found = new Map<string, AgentObject>();
  for (const match of code.matchAll(references)) {
    if (unquote(match[1]) !== catalog.toLowerCase()) continue;
    for (const object of objects) {
      if (object.schema.toLowerCase() !== unquote(match[2]) || object.name.toLowerCase() !== unquote(match[3])) continue;
      if (Boolean(match[4]) !== object.kind.endsWith('_function')) continue;
      if (!match[4] && !['table', 'view'].includes(object.kind)) continue;
      found.set(object.id, object);
    }
  }
  return [...found.values()];
}

export function agentObjects(w: Pick<Worker, 'slug' | 'schemas' | 'settings' | 'copyFormats'>): AgentObject[] {
  const objects: AgentObject[] = [];
  const add = (schema: string, name: string, kind: string, description: string, anchor: string, declaration: AgentObject['declaration']) => {
    const id = objectResourceId(schema, kind, name);
    objects.push({ id, name, schema, kind, description, anchor, links: objectLinks(w.slug, id, anchor), declaration });
  };
  for (const schema of w.schemas) {
    for (const t of schema.tables) add(schema.name, t.name, t.kind, t.comment ?? '', anchorFor(schema.name, t.name), { table: t });
    const groups = new Map<string, WorkerFunction[]>();
    for (const f of schema.functions) {
      const key = `${f.kind}:${f.name}`;
      const group = groups.get(key) ?? [];
      group.push(f);
      groups.set(key, group);
    }
    for (const group of groups.values()) {
      const f = group[0];
      add(schema.name, f.name, `${f.kind}_function`, group.map(f => f.comment ?? '').filter(Boolean).join('\n\n'), anchorFor(schema.name, f.name), { overloads: group });
    }
  }
  for (const s of w.settings) add('', s.name, 'setting', s.description ?? '', `setting-${s.name}`, { setting: s });
  for (const f of w.copyFormats) add('', f.name, 'copy_format', f.summary, f.anchor, { copyFormat: f });
  if (new Set(objects.map(o => o.id)).size !== objects.length) throw new Error(`Duplicate object identity in ${w.slug}`);
  return objects;
}
