// GA4 events for the Orchard pages. Every event name starts with `orchard_`
// so Orchard can be reported on its own; the full list, with parameters, is
// ORCHARD_EVENTS below (register the parameters as GA custom dimensions).
// The Console sends the rest of the funnel server-side (vgi-orchard-auth).
// Only on query.farm, only when gtag is loaded (production builds).
type Runtime = { location: { hostname: string }; sessionStorage?: Pick<Storage, "getItem" | "setItem">; gtag?: (...args: unknown[]) => void };

export const ORCHARD_EVENTS = {
  orchard_connector_view: 'A connector page was opened (worker, category, hostable)',
  orchard_connector_click: 'A connector card was clicked (worker, list_name, position)',
  orchard_search: 'The connector directory was searched (search_term, results)',
  orchard_filter: 'A directory group or filter was chosen (filter_type, filter_value)',
  orchard_sql_copy: 'SQL was copied (worker, snippet)',
  orchard_tab_select: 'A tab was chosen (worker, tab)',
  orchard_hosted_cta_view: 'The "Run this hosted" block was seen (worker, placement)',
  orchard_hosted_cta_click: '"Run this hosted" was clicked (worker, placement)',
  orchard_hosted_learn_click: '"How hosting works" was clicked (worker, placement)',
  orchard_hosted_view: 'The Hosted Orchard page was opened',
  orchard_cta_click: 'Another Orchard call to action (cta: try_demo | try_wasm | open_shell | browse | self_hosting | publish | commission | schedule_call | hosted_overview | console_start | pricing | terms | privacy | subprocessors, placement)',
  orchard_landing_view: 'The Orchard landing page was opened (variant)',
  orchard_first_query: 'First successful live Orchard example per browser tab session (worker, placement, surface)',
  orchard_wasm_start: 'A visitor requested a live demo (worker, placement, surface)',
  orchard_wasm_run: 'A Run in Haybarn WASM finished (worker, outcome: ok | error | fallback, ms, placement)',
} as const;
export type OrchardEvent = keyof typeof ORCHARD_EVENTS;

const clean = (params: Record<string, string | number | boolean | undefined>) =>
  Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== '').map(([k, v]) => [k, typeof v === 'string' ? v.slice(0, 100) : v]));

export function trackOrchard(event: OrchardEvent, params: Record<string, string | number | boolean | undefined> = {}, runtime: Runtime = window): boolean {
  if (!['query.farm', 'www.query.farm'].includes(runtime.location.hostname) || typeof runtime.gtag !== 'function') return false;
  try {
    runtime.gtag('event', event, { ...clean(params), transport_type: 'beacon' });
    return true;
  } catch {
    return false;
  }
}

type Demo = { worker?: string; placement?: string; surface: 'demo' | 'shell' };
const firstQueryKey = 'orchard.firstQuery';
const activated = new WeakSet<Runtime>();

/** Never count a captured result or a failed execution as activation. */
export function reportDemo(demo: Demo, outcome: 'ok' | 'fallback' | 'error', ms: number, runtime: Runtime = window): void {
  if (!trackOrchard('orchard_wasm_run', { ...demo, outcome, ms: Math.round(ms) }, runtime)) return;
  if (outcome !== 'ok' || activated.has(runtime)) return;
  try {
    if (runtime.sessionStorage?.getItem(firstQueryKey)) return;
  } catch { /* Storage may be disabled. Deduplicate in memory instead. */ }
  if (trackOrchard('orchard_first_query', demo, runtime)) {
    activated.add(runtime);
    try { runtime.sessionStorage?.setItem(firstQueryKey, '1'); } catch { /* memory only */ }
  }
}

/** Called after the clipboard write resolves. Only send controlled labels, never SQL. */
export function reportSqlCopy(el: HTMLElement): void {
  const demo = el.closest<HTMLElement>('[data-wasm-run]');
  const worker = el.dataset.orchardWorker ?? demo?.dataset.worker ??
    el.ownerDocument.querySelector<HTMLElement>('[data-orchard-pageview="orchard_connector_view"]')?.dataset.orchardWorker;
  const snippet = el.dataset.orchardSnippet ?? (el.matches('.vcopy') ? 'catalog' :
    demo ? 'demo' : el.closest('.worker-setup') ? 'setup' : 'example');
  trackOrchard('orchard_sql_copy', { worker, snippet, placement: demo?.dataset.placement ?? snippet });
}

/**
 * Declarative tracking: any element with data-orchard-event="<event>" sends
 * that event on click, with its data-orchard-* attributes as parameters
 * (data-orchard-worker="x" → worker: "x"). Elements with
 * data-orchard-view="<event>" send it once when half visible.
 */
const installed = new WeakSet<Document>();
export function installOrchardTracking(root: Document = document): void {
  // Several components on one page may call this; listen once per document.
  if (installed.has(root)) return;
  installed.add(root);
  const paramsOf = (el: HTMLElement) => {
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(el.dataset)) {
      if (k.startsWith('orchard') && k !== 'orchardEvent' && k !== 'orchardView' && k !== 'orchardPageview') out[k.slice(7).replace(/^./, c => c.toLowerCase()).replace(/[A-Z]/g, c => `_${c.toLowerCase()}`)] = v ?? '';
    }
    return out;
  };
  root.addEventListener('sql-copied', event => reportSqlCopy(event.target as HTMLElement));
  root.addEventListener('click', event => {
    const el = (event.target as Element).closest?.('[data-orchard-event]') as HTMLElement | null;
    if (el) trackOrchard(el.dataset.orchardEvent as OrchardEvent, paramsOf(el));
  });
  // data-orchard-pageview="<event>": sent once on load (e.g. orchard_connector_view).
  for (const el of root.querySelectorAll<HTMLElement>('[data-orchard-pageview]')) trackOrchard(el.dataset.orchardPageview as OrchardEvent, paramsOf(el));
  const views = [...root.querySelectorAll<HTMLElement>('[data-orchard-view]')];
  if (!views.length || !('IntersectionObserver' in window)) return;
  const seen = new IntersectionObserver(entries => {
    for (const e of entries) if (e.isIntersecting && e.intersectionRatio >= 0.5) { const el = e.target as HTMLElement; trackOrchard(el.dataset.orchardView as OrchardEvent, paramsOf(el)); seen.unobserve(el); }
  }, { threshold: 0.5 });
  for (const el of views) seen.observe(el);
}

/**
 * Links into the Console carry the GA client and session ids, so the
 * Console's server-side events join the same visitor's funnel.
 */
export function decorateConsoleLinks(gaId: string, root: Document = document, runtime: Runtime = window): void {
  if (typeof runtime.gtag !== 'function') return;
  const links = [...root.querySelectorAll<HTMLAnchorElement>('a[href^="https://auth.queryfarm.cloud/console"]')];
  if (!links.length) return;
  runtime.gtag('get', gaId, 'client_id', (cid: string) => {
    runtime.gtag!('get', gaId, 'session_id', (sid: string) => {
      for (const a of links) {
        const u = new URL(a.href);
        if (cid && /^[\w.-]{1,64}$/.test(cid)) u.searchParams.set('ga_cid', cid);
        if (sid && /^\d{1,20}$/.test(String(sid))) u.searchParams.set('ga_sid', String(sid));
        a.href = u.toString();
      }
    });
  });
}
