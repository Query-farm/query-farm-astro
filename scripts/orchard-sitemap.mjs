// lastmod for Orchard pages, from real dates rather than build time, so a page's
// lastmod only moves when its content does:
//   connector page   → that connector's latest release (catalog release.published_at)
//   category page    → the newest release among the category's connectors
//   landing/directory→ the newest release in the catalog
//   Orchard legal    → the date the page itself states (effective / last updated)
// Category membership comes from taxonomy.mjs (categoriesFor), as the pages use it.
import { readFileSync } from 'node:fs';
import { categories, categoriesFor } from '../src/data/vgi-workers/taxonomy.mjs';

const ORCHARD = '/products/orchard/';
const DIR = `${ORCHARD}connectors/`;

function legalDate(file, constName) {
  try {
    const src = readFileSync(new URL(`../src/pages/legal/${file}`, import.meta.url), 'utf8');
    const m = src.match(new RegExp(`const ${constName} = '([^']+)'`));
    const d = m ? new Date(`${m[1]} 00:00:00 UTC`) : null;
    return d && !Number.isNaN(d.getTime()) ? d.toISOString() : undefined;
  } catch {
    return undefined;
  }
}

export function orchardLastmods() {
  const catalog = JSON.parse(readFileSync(new URL('../src/data/vgi-workers/catalog.generated.json', import.meta.url), 'utf8'));
  /** @type {Map<string, string>} path → ISO date */
  const out = new Map();
  const newest = (a, b) => (!a ? b : !b ? a : a > b ? a : b);
  const byCategory = new Map();
  let overall;
  for (const w of catalog.workers ?? []) {
    const raw = w.release?.published_at;
    const iso = raw && !Number.isNaN(new Date(raw).getTime()) ? new Date(raw).toISOString() : undefined;
    if (!iso) continue;
    out.set(`${DIR}${w.slug}/`, iso);
    overall = newest(overall, iso);
    for (const c of categoriesFor(w.slug)) byCategory.set(c.id, newest(byCategory.get(c.id), iso));
  }
  for (const c of categories) if (byCategory.has(c.id)) out.set(`${DIR}category/${c.id}/`, byCategory.get(c.id));
  if (overall) {
    out.set(ORCHARD, overall);
    out.set(DIR, overall);
  }
  for (const [path, file, name] of [
    ['/legal/orchard-terms/', 'orchard-terms.astro', 'effectiveDate'],
    ['/legal/orchard-privacy/', 'orchard-privacy.astro', 'effectiveDate'],
    ['/legal/subprocessors/', 'subprocessors.astro', 'lastUpdated'],
  ]) {
    const d = legalDate(file, name);
    if (d) out.set(path, d);
  }
  return out;
}

/** Wrap another sitemap serialize: Orchard dates are added where that one set none. */
export function withOrchardLastmod(serialize) {
  const dates = orchardLastmods();
  return item => {
    const next = serialize ? serialize(item) : item;
    if (!next) return next;
    if (next.lastmod) return next;
    const path = new URL(next.url).pathname;
    const d = dates.get(path);
    return d ? { ...next, lastmod: d } : next;
  };
}
