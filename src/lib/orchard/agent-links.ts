export const ORCHARD_ORIGIN = 'https://query.farm';
export const ORCHARD_ROOT = '/products/orchard';
export const ORCHARD_API = `${ORCHARD_ROOT}/api/v1`;
export const absolute = (path: string) => `${ORCHARD_ORIGIN}${path}`;
/** Markdown list of a connector's SQL objects, linking each compact reference. */
export const objectListUrl = (slug: string, page: number) => absolute(`${ORCHARD_ROOT}/connectors/${slug}/${page === 1 ? 'objects' : `objects-${page}`}.md`);
export function connectorLinks(slug: string) {
  const path = `${ORCHARD_ROOT}/connectors/${slug}`;
  return { html: absolute(`${path}/`), llms: absolute(`${path}/llms.txt`),
    markdown: absolute(`${path}/index.md`), json: absolute(`${ORCHARD_API}/connectors/${slug}.json`),
    objects: absolute(`${ORCHARD_API}/connectors/${slug}/objects.json`),
    objectsMarkdown: objectListUrl(slug, 1),
    search: absolute(`${ORCHARD_API}/search.json?kind=object&connector=${slug}&q={query}`) };
}
// Each component is independently encoded: table/function collisions and names
// containing punctuation cannot collide, and IDs survive changes to descriptions.
const component = (text: string) => btoa(String.fromCharCode(...new TextEncoder().encode(text)))
  .replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
export const objectResourceId = (schema: string, kind: string, name: string) => `${kind}.${component(schema)}.${component(name)}`;

// Readable Markdown addresses: objects/<kind>/<schema>/<name>.md (settings and COPY formats
// have no schema: objects/<kind>/<name>.md). They are computed from the object ID, so no
// redirect table is involved; the object function decodes them back to the ID.
const OBJECT_KINDS = new Set(['table', 'view', 'table_function', 'table_in_out_function', 'scalar_function', 'aggregate_function',
  'macro_function', 'table_macro_function', 'other_function', 'setting', 'copy_format']);
const SCHEMALESS = new Set(['setting', 'copy_format']);
const decodeComponent = (text: string) => {
  const b64 = text.replaceAll('-', '+').replaceAll('_', '/');
  return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(atob(b64 + '='.repeat((4 - b64.length % 4) % 4)), c => c.charCodeAt(0)));
};
// Percent-encode everything a Markdown link or a path could misread, parentheses included.
const segment = (text: string) => encodeURIComponent(text).replace(/[!'()*]/g, c => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
export function readableObjectPath(id: string) {
  const [kind, schema, name] = id.split('.');
  return `${kind.replaceAll('_', '-')}/${SCHEMALESS.has(kind) ? '' : `${segment(decodeComponent(schema))}/`}${segment(decodeComponent(name))}`;
}
/** The object ID and optional part named by a readable path (without .md), or null. */
export function parseReadableObjectPath(path: string): { id: string; part?: string } | null {
  const parts = path.split('/');
  const kind = (parts[0] ?? '').replaceAll('-', '_');
  if (!OBJECT_KINDS.has(kind)) return null;
  const size = SCHEMALESS.has(kind) ? 2 : 3;
  if (parts.length !== size && parts.length !== size + 1) return null;
  try {
    const [schema, name] = SCHEMALESS.has(kind) ? ['', decodeURIComponent(parts[1])] : [decodeURIComponent(parts[1]), decodeURIComponent(parts[2])];
    if (!name || (!SCHEMALESS.has(kind) && !schema)) return null;
    return { id: objectResourceId(schema, kind, name), ...(parts.length > size ? { part: parts[size] } : {}) };
  } catch { return null; }
}
export function objectLinks(slug: string, id: string, anchor: string) {
  return { html: `${connectorLinks(slug).html}#${anchor}`,
    markdown: absolute(`${ORCHARD_ROOT}/connectors/${slug}/objects/${readableObjectPath(id)}.md`),
    json: absolute(`${ORCHARD_API}/connectors/${slug}/objects/${id}.json`) };
}
