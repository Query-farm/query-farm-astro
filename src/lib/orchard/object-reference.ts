// Compact, deterministic SQL reference for one Orchard catalog object.
//
// Edge-safe: imported by the Pages Function that serves object Markdown, so it must
// not import catalog data. Everything is derived from the stored object JSON (the
// complete declaration), which stays available unchanged as the JSON alternative.
//
// Rules: every declared fact is rendered at most once in the main reference; facts that
// are not rendered there (all examples, extra tags, semantic-layer metadata) live in
// linked parts. When the main reference would exceed REFERENCE_BUDGET characters, whole
// sections move to parts at item boundaries (column, parameter, paragraph, example),
// leaving a names-and-types summary inline. Nothing is truncated or dropped silently.

export function markdownCode(value: unknown, language = 'json') {
  const content = typeof value === 'string' ? value : JSON.stringify(value, null, 2);
  const fence = '`'.repeat(Math.max(3, ...Array.from(content.matchAll(/`+/g), m => m[0].length + 1)));
  return `${fence}${language}\n${content}\n${fence}`;
}

export interface ObjectReference {
  connector: string;
  connectorName: string;
  catalog?: string;
  repository: string;
  generatedAt: string;
  runtime: { engineVersion: string; protocolVersion: string };
  release: { tag: string } | null;
  object: { id?: string; name?: string; schema?: string; qualifiedName: string; kind: string; description: string; declaration: unknown };
  links: { json: string; connector: string; connectorMarkdown?: string; markdown?: string; html?: string };
  interpretation: string;
}

/** Target size of the main reference and of each part page, in characters. */
export const REFERENCE_BUDGET = 12_000;
export const PART_NAMES = ['columns', 'parameters', 'notes', 'examples', 'metadata'] as const;
export type PartName = typeof PART_NAMES[number];
const PART_TITLES: Record<PartName, string> = {
  columns: 'Columns with descriptions', parameters: 'Parameter details', notes: 'Usage notes',
  examples: 'All examples', metadata: 'Declared metadata not shown in the reference',
};

type Dict = Record<string, unknown>;
interface Arg { name?: string | null; type?: string | null; description?: string | null; default?: unknown; named?: boolean | null;
  position?: number | null; is_named?: boolean; is_positional?: boolean; is_varargs?: boolean; is_table_input?: boolean;
  is_const?: boolean; is_any_type?: boolean; choices?: unknown[] | null; value_range?: string | null; pattern?: string | null }
interface Fn { name: string; kind: string; comment?: string | null; tags?: Dict | null; return_type?: string | null;
  return_type_source?: string | null; declared_return_type?: string | null; return_type_bound_from?: string | null;
  return_type_error?: string | null; macro_definition?: string | null; arguments?: Arg[]; examples?: string[];
  result_columns?: { name?: string | null; type?: string | null; description?: string | null }[] }
interface Table { name: string; kind: string; comment?: string | null; tags?: Dict | null; constraints?: string[];
  columns?: { name: string; type?: string | null; comment?: string | null; nullable?: boolean | null }[] }
interface Example { description: string | null; sql: string; expected?: unknown }

// Keys of a function or table rendered by the main reference or the examples part.
const RENDERED_FN = new Set(['name', 'kind', 'comment', 'tags', 'return_type', 'return_type_source', 'declared_return_type',
  'return_type_bound_from', 'return_type_error', 'macro_definition', 'arguments', 'examples', 'result_columns']);
const RENDERED_TABLE = new Set(['name', 'kind', 'comment', 'tags', 'columns', 'constraints']);
const RENDERED_TAGS = new Set(['vgi.doc_md', 'vgi.example_queries', 'vgi.executable_examples', 'vgi.result_dynamic_columns_md', 'vgi_required_filters']);
const ARG_FLAGS = ['is_varargs', 'is_table_input', 'is_const', 'is_any_type'] as const;
const ARG_RENDERED = new Set(['name', 'type', 'description', 'default', 'named', 'position', 'is_named', 'is_positional', 'choices', 'value_range', 'pattern', ...ARG_FLAGS]);

const norm = (s: string) => s.replace(/\s+/g, ' ').trim().toLowerCase().replace(/[.;:]+$/, '');
const tick = (s: string) => { const n = Math.max(0, ...Array.from(s.matchAll(/`+/g), m => m[0].length)); const f = '`'.repeat(n + 1); return n ? `${f} ${s} ${f}` : `${f}${s}${f}`; };
const oneLine = (s: string | null | undefined) => (s ?? '').replace(/\s*\n\s*/g, ' ').trim();
const isDict = (v: unknown): v is Dict => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
const sqlLiteral = (v: unknown): string => typeof v === 'string' ? `'${v.replaceAll("'", "''")}'` : v === null ? 'NULL'
  : typeof v === 'boolean' ? (v ? 'TRUE' : 'FALSE') : JSON.stringify(v) ?? String(v);
const sameJson = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** A Markdown block split at blank lines outside code fences: the unit of a notes page. */
function paragraphs(md: string) {
  const out: string[] = [];
  let current: string[] = [], fence: string | null = null;
  for (const line of md.split(/\r?\n/)) {
    const marker = line.match(/^\s*(`{3,}|~{3,})/)?.[1];
    if (marker && (!fence || (marker[0] === fence[0] && marker.length >= fence.length))) fence = fence ? null : marker;
    if (!fence && !marker && !line.trim()) { if (current.length) out.push(current.join('\n')); current = []; continue; }
    current.push(line);
  }
  if (current.length) out.push(current.join('\n'));
  return out;
}
/** Demote headings so a worker's Markdown nests under this document's sections. */
const demote = (md: string, level = 3) => {
  let fence: string | null = null;
  return md.split(/\r?\n/).map(line => {
    const marker = line.match(/^\s*(`{3,}|~{3,})/)?.[1];
    if (marker && (!fence || (marker[0] === fence[0] && marker.length >= fence.length))) fence = fence ? null : marker;
    if (fence || marker) return line;
    return line.replace(/^(#{1,6})\s/, (_, h: string) => `${'#'.repeat(Math.min(6, h.length + level - 1))} `);
  }).join('\n');
};

/** Worker Markdown minus the heading naming the object and paragraphs equal to its summary. */
function notesFor(md: string, name: string, summaries: string[]) {
  const known = new Set(summaries.filter(Boolean).map(norm));
  return paragraphs(md).filter((p, i) => !(i === 0 && /^#{1,6}\s/.test(p) && norm(p.replace(/^#+\s*/, '')) === norm(name)) && !known.has(norm(p)));
}

function examplesFor(items: { name?: string; tags?: Dict | null; examples?: string[] }[]): Example[] {
  const out: Example[] = [];
  const add = (description: unknown, sql: unknown, expected?: unknown) => {
    if (typeof sql !== 'string' || !sql.trim()) return;
    const key = sql.replace(/\s+/g, ' ').replace(/;\s*$/, '').trim().toLowerCase();
    const existing = out.find(e => e.sql.replace(/\s+/g, ' ').replace(/;\s*$/, '').trim().toLowerCase() === key);
    if (existing) { if (!existing.description && typeof description === 'string' && description) existing.description = description;
      if (expected !== undefined && existing.expected === undefined) existing.expected = expected; return; }
    out.push({ description: typeof description === 'string' && description ? description : null, sql: sql.trim(), ...(expected !== undefined ? { expected } : {}) });
  };
  for (const o of items) {
    const tags = o.tags ?? {};
    for (const e of Array.isArray(tags['vgi.example_queries']) ? tags['vgi.example_queries'] : []) if (isDict(e)) add(e.description, e.sql);
    for (const sql of o.examples ?? []) add(null, sql);
    for (const e of Array.isArray(tags['vgi.executable_examples']) ? tags['vgi.executable_examples'] : []) if (isDict(e)) add(e.description, e.sql, e.expected_result);
  }
  return out;
}
const exampleBlock = (e: Example) => [...(e.description ? [oneLine(e.description), ''] : []), markdownCode(e.sql, 'sql'),
  ...(e.expected !== undefined ? ['', `Declared expected result: ${tick(JSON.stringify(e.expected))}`] : [])].join('\n');

// --- semantic members: units and column meanings, folded into the column they describe
interface Member { member_id?: string; column?: string; description?: string; unit?: string; unit_parameter?: { argument?: string; values?: Dict } }
const membersByColumn = (tags: Dict | null | undefined) => {
  const map = new Map<string, Member>();
  const members = tags?.['vgi.semantic_members'];
  // Prefer the member named after its column over identifiers (row keys) that reuse it.
  if (Array.isArray(members)) for (const m of members) if (isDict(m) && typeof m.column === 'string'
    && (!map.has(m.column) || (m.member_id === m.column && map.get(m.column)!.member_id !== m.column))) map.set(m.column, m as Member);
  return map;
};
function unitText(m: Member | undefined) {
  if (!m) return '';
  if (typeof m.unit === 'string') return `Unit: ${tick(m.unit)}.`;
  const p = m.unit_parameter;
  if (p && typeof p.argument === 'string' && isDict(p.values))
    return `Unit set by ${tick(p.argument)}: ${Object.entries(p.values).map(([k, v]) => `${sqlLiteral(k)} → ${tick(String(v))}`).join(', ')}.`;
  return '';
}
function describe(primary: string | null | undefined, member: Member | undefined) {
  const a = oneLine(primary), b = oneLine(member?.description);
  const text = !b || norm(a).includes(norm(b)) ? a : !a || norm(b).includes(norm(a)) ? b : `${a} ${b}`;
  return [text, unitText(member)].filter(Boolean).join(' ');
}
const columnLine = (name: string, type: string | null | undefined, extra: string, text: string) =>
  `- ${tick(name || '(unnamed)')} ${type ? type : '(type not declared)'}${extra}${text ? ` — ${text}` : ''}`;
/** Column lines; a primary description shared by several columns that also carry their own is stated once. */
function columnLines(cols: { name: string; type?: string | null; extra?: string; primary?: string | null; member?: Member }[]) {
  const counts = new Map<string, number>();
  for (const c of cols) { const p = oneLine(c.primary); if (p && c.member?.description) counts.set(p, (counts.get(p) ?? 0) + 1); }
  const shared = [...counts].filter(([, n]) => n >= 3).map(([p]) => p);
  const mark = (p: string) => shared.length === 1 ? '(*)' : `(*${shared.indexOf(p) + 1})`;
  const lines = cols.map(c => {
    const p = oneLine(c.primary);
    if (!shared.includes(p)) return columnLine(c.name, c.type, c.extra ?? '', describe(c.primary, c.member));
    // The shared text is in the legend; keep only what this column adds to it.
    const own = c.member?.description && !norm(p).includes(norm(c.member.description)) ? describe('', c.member) : unitText(c.member);
    return columnLine(c.name, c.type, c.extra ?? '', [mark(p), own].filter(Boolean).join(' '));
  });
  const legend = shared.map(p => `${mark(p)} ${p}`);
  return { lines, legend: legend.length ? `Shared description: ${legend.join(' ')}` : '' };
}
/** Long nested types abbreviate to their constructor in the inline summary only. */
const shortType = (t: string | null | undefined) => {
  if (!t) return '(type not declared)';
  if (t.length <= 60) return t;
  const ctor = t.match(/^([A-Za-z_][A-Za-z0-9_ ]*?)\s*\(/)?.[1];
  return ctor ? `${ctor}(…)${/\]$/.test(t) ? '[]' : ''}` : t;
};
const summary = (cols: { name?: string | null; type?: string | null; extra?: string }[]) => {
  const abbreviated = cols.some(c => shortType(c.type) !== (c.type || '(type not declared)'));
  return { text: cols.map(c => `${tick(c.name || '(unnamed)')} ${shortType(c.type)}${c.extra ?? ''}`).join(', '), abbreviated };
};

// --- parameters
const argName = (a: Arg, i: number) => a.name || `(unnamed #${i + 1})`;
const isNamed = (a: Arg) => Boolean(a.named || a.is_named);
const isPositional = (a: Arg) => a.is_positional ?? !a.named;
function defaultText(a: Arg) {
  if (!('default' in a)) return 'default not declared';
  if (a.default === null) return isPositional(a) ? '' : 'default NULL (declared)';
  return `default ${typeof a.default === 'string' ? a.default : JSON.stringify(a.default)}`;
}
function signature(qualified: string, f: Fn) {
  const args = f.arguments ?? [];
  const ret = ['table', 'table_in_out', 'table_macro'].includes(f.kind) ? ' -> TABLE' : f.return_type ? ` -> ${f.return_type}` : '';
  if (!args.length) return markdownCode(`${qualified}()${ret}`, 'sql');
  const lines = args.map((a, i) => {
    const head = `${isNamed(a) && !isPositional(a) ? `${argName(a, i)} := ` : `${argName(a, i)} `}${a.type || '/* type not declared */'}${a.is_varargs ? ', ...' : ''}${i < args.length - 1 ? ',' : ''}`;
    const d = defaultText(a);
    return `  ${head}${d ? `  -- ${d}` : ''}`;
  });
  return markdownCode(`${qualified}(\n${lines.join('\n')}\n)${ret}`, 'sql');
}
function parameterLine(a: Arg, i: number) {
  const how = isPositional(a) && isNamed(a) ? 'positional or named' : isPositional(a) ? `positional${typeof a.position === 'number' ? ` #${a.position + 1}` : ''}` : 'named';
  const facts = [how, ...ARG_FLAGS.filter(k => a[k]).map(k => k.slice(3).replace('_', ' ')),
    ...(a.choices?.length ? [`choices ${a.choices.map(sqlLiteral).join(', ')}`] : []),
    ...(a.value_range ? [`range ${tick(a.value_range)}`] : []), ...(a.pattern ? [`pattern ${tick(a.pattern)}`] : [])];
  const extra = Object.entries(a).filter(([k, v]) => !ARG_RENDERED.has(k) && v !== null && v !== false && v !== undefined)
    .map(([k, v]) => `${k} ${tick(JSON.stringify(v))}`);
  return `- ${tick(argName(a, i))} (${[...facts, ...extra].join('; ')})${a.description ? ` — ${oneLine(a.description)}` : ''}`;
}

const CALL: Record<string, (q: string) => string> = {
  table: q => `Table function: \`SELECT … FROM ${q}(…)\`.`,
  table_in_out: q => `Table in-out function: \`SELECT … FROM ${q}(…)\`; a table input argument takes a subquery or table.`,
  table_macro: q => `Table macro: \`SELECT … FROM ${q}(…)\`.`,
  scalar: q => `Scalar function: \`SELECT ${q}(…)\`.`,
  aggregate: q => `Aggregate function: \`SELECT ${q}(…) FROM … [GROUP BY …]\`.`,
  macro: q => `Scalar macro: \`SELECT ${q}(…)\`.`,
};

// --- sections and splitting
interface Section { text: string; part?: Exclude<PartName, 'examples' | 'metadata'>; compact?: string; units?: string[] }

/** Pack units into pages of at most REFERENCE_BUDGET characters; an oversized unit gets its own page. */
function paginate(units: string[], header = 600) {
  const pages: string[][] = [];
  let page: string[] = [], size = header;
  for (const u of units) {
    if (page.length && size + u.length + 2 > REFERENCE_BUDGET) { pages.push(page); page = []; size = header; }
    page.push(u); size += u.length + 2;
  }
  if (page.length) pages.push(page);
  return pages;
}

export interface RenderedReference { main: string; parts: Map<string, string> }

export function renderObjectReference(doc: ObjectReference): RenderedReference {
  const decl = (isDict(doc.object.declaration) ? doc.object.declaration : {}) as { table?: Table; overloads?: Fn[]; setting?: Dict; copyFormat?: Dict };
  const q = doc.object.qualifiedName;
  const base = (doc.links.markdown ?? '').replace(/\.md$/, '');
  const partUrl = (name: string) => base ? `${base}/${name}.md` : `${name}.md`;
  const sections: Section[] = [];
  const partUnits = new Map<PartName, string[]>();
  const addUnits = (p: PartName, units: string[]) => partUnits.set(p, [...(partUnits.get(p) ?? []), ...units]);
  const metadata: string[] = [];
  const metaKeys: string[] = [];
  let examples: Example[] = [];
  let positionalNull = false;

  const tagMetadata = (label: string, tags: Dict | null | undefined, shown: Dict) => {
    for (const [key, value] of Object.entries(tags ?? {})) {
      if (RENDERED_TAGS.has(key)) continue;
      if (key === 'vgi.result_columns_schema' && sameJson(value, shown.result_columns)) {
        metadata.push(`### ${label}${tick(key)}\n\nIdentical to the declared result columns, which the reference renders.`); continue;
      }
      if (key === 'vgi.doc_llm') { metadata.push(`### ${label}${tick(key)}\n\nA plain-text variant of the usage notes:\n\n${oneLine(String(value))}`); metaKeys.push(key); continue; }
      metaKeys.push(Array.isArray(value) ? `${key} (${value.length} ${value.length === 1 ? 'entry' : 'entries'})` : key);
      if (Array.isArray(value) && value.length > 1 && value.every(v => isDict(v) || Array.isArray(v)))
        metadata.push(`### ${label}${tick(key)}\n\nOne declared entry per line:`, ...value.map(v => `- ${tick(JSON.stringify(v))}`));
      else metadata.push(`### ${label}${tick(key)}\n\n${markdownCode(JSON.stringify(value))}`);
    }
  };
  const otherFields = (label: string, item: Dict, rendered: Set<string>) => {
    const rest = Object.entries(item).filter(([k]) => !rendered.has(k));
    if (rest.length) metadata.push(`### ${label}Other declared fields\n\n${rest.map(([k, v]) => `- ${tick(k)}: ${tick(JSON.stringify(v))}`).join('\n')}`);
  };

  if (decl.overloads?.length) {
    const fns = decl.overloads;
    const many = fns.length > 1;
    const kind = fns[0].kind;
    sections.push({ text: (CALL[kind] ?? (q2 => `Function (${kind}): \`${q2}(…)\`.`))(q) + ' Pass positional arguments in order, then named arguments as `name := value`.' });
    // Usage notes: one copy of each distinct worker Markdown.
    const docs = [...new Set(fns.map(f => typeof f.tags?.['vgi.doc_md'] === 'string' ? f.tags['vgi.doc_md'] as string : '').filter(Boolean))];
    const summaries = [doc.object.description, ...fns.map(f => f.comment ?? '')];
    const noteUnits = docs.flatMap(d => notesFor(d, fns[0].name, summaries)).map(p => demote(p));
    if (noteUnits.length) sections.push({ text: `## Usage notes\n\n${noteUnits.join('\n\n')}`, part: 'notes', units: noteUnits,
      compact: `## Usage notes\n\nMoved to [usage notes](${partUrl('notes')}) to keep this page short (${plural(noteUnits.length, 'paragraph')}).` });
    const sharedColumns = fns.every(f => sameJson(f.result_columns ?? [], fns[0].result_columns ?? []));
    fns.forEach((f, n) => {
      const label = many ? `Overload ${n + 1} of ${fns.length}` : '';
      const args = f.arguments ?? [];
      if (args.some(a => a.default === null && isPositional(a))) positionalNull = true;
      const head = [many ? `## ${label}` : '## Signature', '', ...(many && f.comment && norm(f.comment) !== norm(doc.object.description) ? [oneLine(f.comment), ''] : []),
        signature(q, f)];
      const ret: string[] = [];
      if (f.return_type_source && f.return_type_source !== 'declared') ret.push(`Return type source: ${f.return_type_source}${f.return_type_bound_from ? `, bound from ${tick(f.return_type_bound_from)}` : ''}${f.declared_return_type ? `; declared ${tick(f.declared_return_type)}` : ''}.`);
      else if (f.declared_return_type && f.declared_return_type !== f.return_type) ret.push(`Declared return type: ${tick(f.declared_return_type)}.`);
      if (!['table', 'table_in_out', 'table_macro'].includes(f.kind) && !f.return_type) ret.push('Return type: not declared.');
      if (f.return_type_error) ret.push(`Return type error: ${oneLine(f.return_type_error)}`);
      if (f.macro_definition) ret.push(`Macro definition:\n\n${markdownCode(f.macro_definition, 'sql')}`);
      sections.push({ text: [...head, ...(ret.length ? ['', ...ret] : [])].join('\n') });
      if (args.length) {
        const units = args.map(parameterLine);
        const h = many ? `### Parameters (overload ${n + 1})` : '## Parameters';
        sections.push({ text: `${h}\n\n${units.join('\n')}`, part: 'parameters', units: many ? [`### Overload ${n + 1}`, ...units] : units,
          compact: `${h}\n\nNames, types and defaults are in the signature. Positions, choices, ranges, patterns and descriptions: [parameter details](${partUrl('parameters')}).` });
      }
      const cols = f.result_columns ?? [];
      if (cols.length && (!many || !sharedColumns || n === fns.length - 1)) {
        const members = membersByColumn(f.tags);
        const h = many && !sharedColumns ? `### Result columns (overload ${n + 1})` : '## Result columns';
        const { lines, legend } = columnLines(cols.map(c => ({ name: c.name ?? '', type: c.type, primary: c.description, member: members.get(c.name ?? '') })));
        const units = legend ? [...lines, legend] : lines;
        const sum = summary(cols);
        sections.push({ text: `${h}\n\n${plural(cols.length, 'column')}, in output order:\n\n${lines.join('\n')}${legend ? `\n\n${legend}` : ''}`, part: 'columns',
          units: many && !sharedColumns ? [`### Overload ${n + 1}`, ...units] : units,
          compact: `${h}\n\n${plural(cols.length, 'column')}, in output order: ${sum.text}.\n\n${sum.abbreviated ? 'Nested types are abbreviated here. Full types, descriptions' : 'Descriptions'} and units: [columns](${partUrl('columns')}).` });
      }
      const dynamic = f.tags?.['vgi.result_dynamic_columns_md'];
      if (typeof dynamic === 'string' && dynamic.trim() && (n === 0 || !sameJson(dynamic, fns[0].tags?.['vgi.result_dynamic_columns_md']))) {
        const units = paragraphs(dynamic).map(p => demote(p, 4));
        const h = '## Result columns depend on the arguments';
        sections.push({ text: `${h}\n\n${units.join('\n\n')}`, part: 'columns', units: [h.replace('##', '###'), ...units],
          compact: `${h}\n\nThe column set varies with the arguments: [column rules](${partUrl('columns')}).` });
      }
      tagMetadata(many ? `Overload ${n + 1}: ` : '', f.tags, f as unknown as Dict);
      otherFields(many ? `Overload ${n + 1}: ` : '', f as unknown as Dict, RENDERED_FN);
      const extraArgs = args.map((a, i) => [argName(a, i), Object.keys(a).filter(k => !ARG_RENDERED.has(k))] as const).filter(([, k]) => k.length);
      if (extraArgs.length) metaKeys.push('additional argument fields (shown in parameter details)');
    });
    examples = examplesFor(fns);
  } else if (decl.table) {
    const t = decl.table;
    sections.push({ text: `${t.kind === 'view' ? 'View' : 'Table'}: \`SELECT … FROM ${q}\`.` });
    const doc_md = typeof t.tags?.['vgi.doc_md'] === 'string' ? t.tags['vgi.doc_md'] as string : '';
    const noteUnits = doc_md ? notesFor(doc_md, t.name, [doc.object.description, t.comment ?? '']).map(p => demote(p)) : [];
    if (noteUnits.length) sections.push({ text: `## Usage notes\n\n${noteUnits.join('\n\n')}`, part: 'notes', units: noteUnits,
      compact: `## Usage notes\n\nMoved to [usage notes](${partUrl('notes')}) to keep this page short.` });
    const filters = t.tags?.['vgi_required_filters'];
    if (Array.isArray(filters) && filters.length) sections.push({ text: `## Required filters\n\nDeclared by \`vgi_required_filters\`. Each line is one group; alternatives within a group are separated by "or":\n\n${filters.map(g => `- ${(Array.isArray(g) ? g : [g]).map(p => tick(Array.isArray(p) ? p.join('.') : String(p))).join(' or ')}`).join('\n')}` });
    const cols = t.columns ?? [];
    const members = membersByColumn(t.tags);
    if (cols.length) {
      const nullability = (c: typeof cols[number]) => c.nullable === false ? ' NOT NULL' : c.nullable === true ? ' NULL' : '';
      const { lines, legend } = columnLines(cols.map(c => ({ name: c.name, type: c.type, extra: nullability(c), primary: c.comment, member: members.get(c.name) })));
      const sum = summary(cols.map(c => ({ name: c.name, type: c.type, extra: c.nullable === false ? ' NOT NULL' : '' })));
      sections.push({ text: `## Columns\n\n${plural(cols.length, 'column')}:\n\n${lines.join('\n')}${legend ? `\n\n${legend}` : ''}`, part: 'columns', units: legend ? [...lines, legend] : lines,
        compact: `## Columns\n\n${plural(cols.length, 'column')}: ${sum.text}.\n\n${sum.abbreviated ? 'Nested types are abbreviated here. Full types, descriptions' : 'Descriptions'} and units: [columns](${partUrl('columns')}).` });
    } else sections.push({ text: '## Columns\n\nNo columns declared.' });
    if (t.constraints?.length) sections.push({ text: `Constraints: ${t.constraints.map(tick).join(', ')}.` });
    tagMetadata('', t.tags, t as unknown as Dict);
    otherFields('', t as unknown as Dict, RENDERED_TABLE);
    examples = examplesFor([t]);
  } else if (decl.setting) {
    const s = decl.setting;
    sections.push({ text: ['## Setting', '', `- Name: ${tick(String(s.name))}`, `- Type: ${s.type ? tick(String(s.type)) : 'not declared'}`,
      ...('scope' in s ? [`- Scope: ${s.scope ?? 'not declared'}`] : []),
      `- Value at harvest: ${'value' in s ? tick(JSON.stringify(s.value)) : 'not declared'}`,
      ...Object.entries(s).filter(([k]) => !['name', 'type', 'scope', 'value', 'description'].includes(k)).map(([k, v]) => `- ${k}: ${tick(JSON.stringify(v))}`)].join('\n') });
  } else if (decl.copyFormat) {
    const c = decl.copyFormat as { format?: string; reads?: boolean; writes?: boolean; docMd?: string; options?: { name: string; type: string; description: string }[]; examples?: { description: string; sql: string }[] } & Dict;
    const dirs = [c.reads ? `\`COPY … FROM '…' (FORMAT ${c.format})\`` : '', c.writes ? `\`COPY … TO '…' (FORMAT ${c.format})\`` : ''].filter(Boolean);
    sections.push({ text: `COPY format ${tick(String(c.format))}: ${dirs.length ? dirs.join('; ') : 'direction not declared'}.` });
    if (c.docMd) { const units = notesFor(c.docMd, String(c.name ?? ''), [doc.object.description, String(c.summary ?? '')]).map(p => demote(p));
      if (units.length) sections.push({ text: `## Usage notes\n\n${units.join('\n\n')}`, part: 'notes', units, compact: `## Usage notes\n\n[Usage notes](${partUrl('notes')}).` }); }
    const opts = c.options ?? [];
    if (opts.length) { const units = opts.map(o => `- ${tick(o.name)} ${o.type}${o.description ? ` — ${oneLine(o.description)}` : ''}`);
      sections.push({ text: `## Options\n\n${units.join('\n')}`, part: 'parameters', units, compact: `## Options\n\n${opts.map(o => `${tick(o.name)} ${o.type}`).join(', ')}. Descriptions: [options](${partUrl('parameters')}).` }); }
    examples = (c.examples ?? []).map(e => ({ description: e.description || null, sql: e.sql }));
    otherFields('', c, new Set(['name', 'format', 'reads', 'writes', 'title', 'summary', 'docMd', 'options', 'examples', 'anchor']));
  }

  if (examples.length) addUnits('examples', examples.map((e, i) => `### Example ${i + 1}\n\n${exampleBlock(e)}`));
  if (metadata.length) addUnits('metadata', metadata);

  // Main reference: header, then sections; collapse parts until within budget.
  const kindLabel = doc.object.kind.replaceAll('_', ' ');
  const header = (links: string) => [`# ${doc.connectorName}: ${q}`, '',
    `${kindLabel[0]?.toUpperCase()}${kindLabel.slice(1)} · connector release ${doc.release?.tag ?? 'unknown'} · DuckDB or Haybarn ${doc.runtime.engineVersion}, VGI protocol ${doc.runtime.protocolVersion}.`, '',
    ...(doc.object.description ? [doc.object.description.trim(), ''] : []), links, ''].join('\n');
  const inline = examples.slice(0, 2);
  const tail = () => {
    const out: string[] = [];
    if (inline.length) out.push(`## Example${inline.length > 1 ? 's' : ''}`, '', ...inline.map(e => exampleBlock(e) + '\n'));
    if (examples.length > inline.length || examples.some(e => e.expected !== undefined)) out.push(`[All ${plural(examples.length, 'example')}](${partUrl('examples')}).`, '');
    if (metaKeys.length) out.push('## Additional declared metadata', '', `Not repeated here: ${metaKeys.map(k => tick(k)).join(', ')}. See [declared metadata](${partUrl('metadata')}); units and column meanings above already include \`vgi.semantic_members\` where declared.`, '');
    out.push('## Reading this reference', '', ['Defaults appear exactly as declared; "default not declared" means unknown and "default NULL (declared)" is a declared null.',
      positionalNull ? 'Positional parameters whose declaration records a null default are shown without one.' : '',
      'Examples are documentation, not execution evidence.',
      `Metadata generated ${doc.generatedAt} from ${doc.repository}.`].filter(Boolean).join(' '), '');
    return out.join('\n');
  };
  const collapsed = new Set<Section['part']>();
  const build = () => {
    const parts = [...new Set(sections.filter(s => s.part && collapsed.has(s.part)).map(s => s.part!)), ...(['examples', 'metadata'] as const).filter(p => partUnits.has(p))];
    const linkList = [`[Full JSON declaration](${doc.links.json})`, ...parts.map(p => `[${PART_TITLES[p].toLowerCase()}](${partUrl(p)})`),
      `[connector setup](${doc.links.connectorMarkdown ?? doc.links.connector})`];
    const links = `Compact SQL reference generated from the catalog declaration. Also available: ${linkList.join(' · ')}. Read connector setup first if you have not.`;
    return [header(links), ...sections.map(s => s.part && collapsed.has(s.part) ? s.compact ?? s.text : s.text).map(t => t + '\n'), tail()].join('\n');
  };
  let main = build();
  for (const part of ['columns', 'notes', 'parameters'] as const) {
    if (main.length <= REFERENCE_BUDGET) break;
    if (!sections.some(s => s.part === part)) continue;
    collapsed.add(part);
    for (const s of sections) if (s.part === part) addUnits(part, s.units ?? [s.text]);
    main = build();
  }

  const parts = new Map<string, string>();
  for (const name of PART_NAMES) {
    const units = partUnits.get(name);
    if (!units?.length) continue;
    const pages = paginate(units);
    pages.forEach((page, i) => {
      const id = i === 0 ? name : `${name}-${i + 1}`;
      const nav = [`[Main reference](${doc.links.markdown ?? ''})`, ...(i > 0 ? [`[previous page](${partUrl(i === 1 ? name : `${name}-${i}`)})`] : []),
        ...(i < pages.length - 1 ? [`[next page](${partUrl(`${name}-${i + 2}`)})`] : []), `[full JSON declaration](${doc.links.json})`];
      parts.set(id, [`# ${q}: ${PART_TITLES[name].toLowerCase()}${pages.length > 1 ? ` (page ${i + 1} of ${pages.length})` : ''}`, '',
        `${doc.connectorName} connector release ${doc.release?.tag ?? 'unknown'}. ${nav.join(' · ')}.`, '', page.join('\n\n'), ''].join('\n'));
    });
  }
  return { main, parts };
}

export const PART_PATTERN = /^(columns|parameters|notes|examples|metadata)(?:-([2-9]|[1-9]\d{1,3}))?$/;
