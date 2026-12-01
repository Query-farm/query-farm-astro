export const ORCHARD_ORIGIN = 'https://query.farm';
export const ORCHARD_ROOT = '/products/orchard';
export const ORCHARD_API = `${ORCHARD_ROOT}/api/v1`;
export const absolute = (path: string) => `${ORCHARD_ORIGIN}${path}`;
export function connectorLinks(slug: string) {
  const path = `${ORCHARD_ROOT}/connectors/${slug}`;
  return { html: absolute(`${path}/`), llms: absolute(`${path}/llms.txt`),
    markdown: absolute(`${path}/index.md`), json: absolute(`${ORCHARD_API}/connectors/${slug}.json`),
    objects: absolute(`${ORCHARD_API}/connectors/${slug}/objects.json`),
    search: absolute(`${ORCHARD_API}/search.json?kind=object&connector=${slug}&q={query}`) };
}
// Each component is independently encoded: table/function collisions and names
// containing punctuation cannot collide, and IDs survive changes to descriptions.
const component = (text: string) => btoa(String.fromCharCode(...new TextEncoder().encode(text)))
  .replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
export const objectResourceId = (schema: string, kind: string, name: string) => `${kind}.${component(schema)}.${component(name)}`;
export function objectLinks(slug: string, id: string, anchor: string) {
  return { html: `${connectorLinks(slug).html}#${anchor}`,
    markdown: absolute(`${ORCHARD_ROOT}/connectors/${slug}/objects/${id}.md`),
    json: absolute(`${ORCHARD_API}/connectors/${slug}/objects/${id}.json`) };
}
