// Client side of the Orchard "Run in Haybarn WASM" blocks (WasmTryIt.astro): runs the
// block's statements in the page (wasm-run.ts loads the engine on the first click),
// renders the live rows, and falls back to the captured result on failure.
// Sends orchard_wasm_run { worker, outcome: ok | error | fallback, ms, placement }.
import { runInHaybarnWasm } from '../components/orchard/landing/wasm-run';
import { reportDemo, trackOrchard } from '../lib/orchard/analytics';

const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** Wall-clock time of the fetch, in the visitor's own time zone (proof the rows are live). */
const fetchedAt = () => new Date().toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });

export function liveTableHtml(r: { columns: string[]; rows: string[][]; numeric: boolean[]; ms: number }): string {
  const head = r.columns.map((c, i) => `<th class="whitespace-nowrap px-4 py-2 font-medium text-soil-600 ${r.numeric[i] ? 'text-right' : 'text-left'}">${esc(c)}</th>`).join('');
  const body = r.rows
    .map(row => `<tr class="border-t border-soil-200 first:border-t-0">${row.map((v, i) => `<td class="px-4 py-1.5 ${r.numeric[i] ? 'qf-figure whitespace-nowrap text-right text-sun-700' : 'whitespace-nowrap text-soil-900'}">${esc(v)}</td>`).join('')}</tr>`)
    .join('');
  return `<div class="overflow-hidden rounded-xl border border-field-700/40 bg-soil-100">
    <div class="wr-meta flex items-center gap-2 border-b border-soil-300/70 px-4 py-2.5 text-[12.5px] font-medium text-field-700"><span class="inline-block h-2 w-2 shrink-0 rounded-full bg-field-600"></span>Live result · Haybarn WASM · ${Math.round(r.ms)} ms<span class="ml-auto font-normal text-soil-600">fetched at ${fetchedAt()} (your local time)</span></div>
    <div class="overflow-x-auto"><table class="w-full font-mono text-[12.5px]"><thead><tr class="border-b border-soil-300/70">${head}</tr></thead><tbody>${body}</tbody></table></div></div>`;
}

export function wireWasmRuns(root: ParentNode = document, run = runInHaybarnWasm): void {
  for (const block of root.querySelectorAll<HTMLElement>('[data-wasm-run]')) {
    if (block.dataset.wired) continue;
    block.dataset.wired = '1';
    const btn = block.querySelector<HTMLButtonElement>('.wr-btn')!;
    const label = block.querySelector<HTMLElement>('.wr-label')!;
    const status = block.querySelector<HTMLElement>('.wr-status')!;
    const live = block.querySelector<HTMLElement>('.wr-live')!;
    const captured = block.querySelector<HTMLElement>('.wr-captured');
    const statements: string[] = JSON.parse(block.dataset.statements ?? '[]');
    const demo = { worker: block.dataset.worker, placement: block.dataset.placement, surface: 'demo' } as const;
    const tutorial = demo.placement === 'tutorial';

    btn.addEventListener('click', async () => {
      btn.disabled = true;
      trackOrchard('orchard_wasm_start', demo);
      label.textContent = tutorial ? 'Running…' : 'Running in Haybarn WASM…';
      status.textContent = tutorial
        ? 'Connecting to the data source. The first run may take a few seconds.'
        : 'Starting the engine and attaching the hosted worker…';
      const started = performance.now();
      try {
        const r = await run(statements);
        live.innerHTML = liveTableHtml(r);
        live.hidden = false;
        if (captured) captured.hidden = true;
        status.textContent = r.rows.length
          ? `${r.rows.length} live ${r.rows.length === 1 ? 'row' : 'rows'}${tutorial ? ' returned.' : ', fetched just now from the hosted connector.'}`
          : 'The query ran and returned no rows.';
        label.textContent = 'Run again';
        reportDemo(demo, 'ok', r.ms);
      } catch (e) {
        live.hidden = true;
        const why = e instanceof Error ? e.message.slice(0, 160) : String(e);
        if (captured) {
          captured.hidden = false;
          status.textContent = `Couldn't run it live here (${why}); showing the captured result.`;
        } else if (tutorial) {
          status.textContent = 'The live query failed. Try again or continue with the saved results below.';
        } else {
          status.textContent = `Couldn't run it live here (${why}).`;
        }
        label.textContent = 'Try again';
        reportDemo(demo, captured ? 'fallback' : 'error', performance.now() - started);
      } finally {
        btn.disabled = false;
      }
    });
  }
}
