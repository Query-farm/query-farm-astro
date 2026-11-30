// Run a connector's example in Haybarn WASM, in the page: the same engine, session
// and VGI extension loading the /vgi/ tour and LiveTrainBoard use (src/lib/repl).
// Everything heavy (the engine, apache-arrow) is imported on the first Run only.

export interface WasmResult {
  columns: string[];
  rows: string[][];
  numeric: boolean[];
  ms: number;
}

const MAX_ROWS = 10;

/** Execute each statement in order on a fresh session; the last one's rows are returned. */
export async function runInHaybarnWasm(statements: string[]): Promise<WasmResult> {
  const started = performance.now();
  const [{ ensureEngine, ensureExtension, createSession }, arrow, fmt, shell] = await Promise.all([
    import('../../../lib/repl/duckdb-boot'),
    import('apache-arrow'),
    import('../../../lib/repl/format'),
    import('../../../lib/repl/shell-table-renderer'),
  ]);
  await ensureEngine([{ name: 'VGI', source: 'community' }]);
  const [ext, session] = await Promise.all([ensureExtension('VGI', 'community'), createSession()]);
  if (!ext.ok) throw new Error(`The VGI extension did not load in Haybarn WASM (${ext.error ?? 'unknown error'})`);

  // ICU (time zones): connector results often carry TIMESTAMP WITH TIME ZONE, and casts
  // or formatting on those need it. Best-effort; a query that doesn't need it still runs.
  for (const sql of ['INSTALL icu', 'LOAD icu']) await session.runQuery(sql);

  let last: ArrayBuffer | undefined;
  for (const sql of statements) {
    const r = await session.runQuery(sql);
    if (!r.ok) throw new Error(r.error ?? 'Query failed');
    last = r.buffer;
  }
  if (!last) return { columns: [], rows: [], numeric: [], ms: performance.now() - started };

  const table = arrow.tableFromIPC(last);
  const fields = table.schema.fields;
  const rows: string[][] = [];
  for (let i = 0; i < Math.min(table.numRows, MAX_ROWS); i++) {
    rows.push(fields.map((f, c) => fmt.formatCellValue(fmt.safeGetArrowValue(table.getChildAt(c), i, f), f.name, f)));
  }
  return {
    columns: fields.map(f => f.name),
    rows,
    numeric: fields.map(f => shell.isNumericField(f)),
    ms: performance.now() - started,
  };
}
