// Measure compact object references across the fleet (no build needed):
//   node scripts/orchard-agents/measure-references.mjs [--json out.json] [--show slug/name]
// Loads catalog data through Vite (import.meta.glob, TOML), like the Orchard data tests.
import { writeFileSync } from 'node:fs';
import { createServer } from 'vite';

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
const { workers } = await vite.ssrLoadModule('/src/data/vgi-workers/index.ts');
const { objectsFor, objectExport, connectorMarkdown } = await vite.ssrLoadModule('/src/lib/orchard/agent-docs.ts');
const { renderObjectReference, REFERENCE_BUDGET } = await vite.ssrLoadModule('/src/lib/orchard/object-reference.ts');

const args = process.argv.slice(2);
const flag = name => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const show = flag('--show');
const rows = [];
for (const w of workers) {
  const setup = connectorMarkdown(w).length;
  for (const o of objectsFor(w)) {
    const doc = objectExport(w, o);
    const json = JSON.stringify(doc).length;
    const { main, parts } = renderObjectReference(doc);
    const partSizes = Object.fromEntries([...parts].map(([k, v]) => [k, v.length]));
    rows.push({ connector: w.slug, name: o.name, kind: o.kind, json, main: main.length, setup, parts: partSizes,
      collapsed: ['columns', 'parameters', 'notes'].filter(p => p in partSizes) });
    if (show === `${w.slug}/${o.name}`) { console.log(main); for (const [k, v] of parts) console.log(`\n======== PART ${k}\n${v}`); }
  }
}
if (!show) {
  const mains = rows.map(r => r.main).sort((a, b) => a - b);
  const q = p => mains[Math.min(mains.length - 1, Math.floor(p * mains.length))];
  const over = rows.filter(r => r.main > REFERENCE_BUDGET);
  const partsOver = rows.flatMap(r => Object.entries(r.parts).filter(([, n]) => n > REFERENCE_BUDGET).map(([k, n]) => `${r.connector}/${r.name}:${k}=${n}`));
  console.log(`objects ${rows.length}; main p50 ${q(.5)} p90 ${q(.9)} p99 ${q(.99)} max ${mains.at(-1)}; over ${REFERENCE_BUDGET}: ${over.length}`);
  console.log(`with collapsed sections: ${rows.filter(r => r.collapsed.length).length}; part pages over budget: ${partsOver.length}`);
  for (const r of over.sort((a, b) => b.main - a.main).slice(0, 10)) console.log('  over', r.connector, r.name, r.main, r.collapsed.join(','));
  for (const p of partsOver.slice(0, 10)) console.log('  part', p);
  const om = rows.filter(r => r.connector === 'open-meteo').sort((a, b) => b.main - a.main);
  for (const r of om) console.log(`  open-meteo ${r.name.padEnd(22)} json ${String(r.json).padStart(6)} main ${String(r.main).padStart(6)} setup+main ${r.setup + r.main} parts ${JSON.stringify(r.parts)}`);
  const big = [...rows].sort((a, b) => b.json - a.json).slice(0, 8);
  for (const r of big) console.log('  largest-json', r.connector, r.name, r.json, '→ main', r.main, r.collapsed.join(','));
}
const out = flag('--json');
if (out) writeFileSync(out, JSON.stringify(rows));
await vite.close();
