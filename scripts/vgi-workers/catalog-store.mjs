// Read the Orchard worker catalog from Node: one JSON file per worker under
// src/data/vgi-workers/catalog/ (<repo>.json) plus _meta.json for generated_at.
// See catalog_store.py, which writes it. A legacy single {generated_at, workers}
// .json file is accepted too, so --catalog FILE flags keep working.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const CATALOG_DIR = fileURLToPath(new URL('../../src/data/vgi-workers/catalog/', import.meta.url));
const META = '_meta.json';

export function readCatalog(path = CATALOG_DIR) {
  if (path.endsWith('.json') && statSync(path, { throwIfNoEntry: false })?.isFile()) return JSON.parse(readFileSync(path, 'utf8'));
  const files = readdirSync(path).filter(f => f.endsWith('.json')).sort();
  const meta = files.includes(META) ? JSON.parse(readFileSync(join(path, META), 'utf8')) : {};
  const workers = files.filter(f => f !== META).map(f => JSON.parse(readFileSync(join(path, f), 'utf8')));
  workers.sort((a, b) => (a.repo < b.repo ? -1 : a.repo > b.repo ? 1 : 0));
  return { generated_at: meta.generated_at ?? '', workers };
}
