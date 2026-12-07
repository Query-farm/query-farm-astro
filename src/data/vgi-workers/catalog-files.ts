// Assemble worker records from import.meta.glob results over src/data/vgi-workers/catalog/
// (layout: scripts/vgi-workers/catalog_store.py). A worker is either catalog/<repo>.json
// or, above 20 MB, a catalog/<repo>/ directory: _worker.json (the record without
// `schemas`, plus `schema_files` in order) and one file per schema.
type Json = Record<string, unknown>;

/** `files` maps glob paths to modules; `base` is the catalog directory's prefix in them. */
export function assembleWorkers(files: Record<string, unknown>, base: string, withSchemas = true): Json[] {
  const workers: [string, Json][] = [];
  for (const [path, value] of Object.entries(files)) {
    const rel = path.slice(base.length);
    if (rel === '_meta.json') continue;
    if (!rel.includes('/')) { workers.push([rel.replace(/\.json$/, ''), value as Json]); continue; }
    const [dir, file] = rel.split('/');
    if (file !== '_worker.json') continue;
    const { schema_files: schemaFiles, ...rest } = value as Json & { schema_files: string[] };
    if (!withSchemas) { workers.push([dir, rest]); continue; }
    const schemas = schemaFiles.map(f => {
      const schema = files[`${base}${dir}/${f}`];
      if (!schema) throw new Error(`catalog/${dir}: missing schema file ${f}`);
      return schema;
    });
    workers.push([dir, { ...rest, schemas }]);
  }
  return workers.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([, w]) => w);
}
