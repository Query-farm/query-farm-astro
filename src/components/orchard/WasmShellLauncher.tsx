/**
 * "Open in SQL shell": opens the same interactive Haybarn WASM shell the /vgi/ pages use
 * (ExampleShell) under a Run-in-Haybarn-WASM block, with the vgi extension loaded, the demo
 * worker ATTACHed at its hosted URL and the demo query already run, so the visitor can
 * keep typing SQL. The shell (and the engine) load only on click.
 *
 * The button renders where the island sits (beside Run); the shell is portalled into the
 * block's `.wr-shell` container (the closest [data-wasm-run] element, else the next
 * sibling `.wr-shell`).
 */
import { reportDemo, trackOrchard } from "../../lib/orchard/analytics";
import { useCallback, lazy, Suspense, useRef, useState } from "react";
import { createPortal } from "react-dom";

const ExampleShell = lazy(() => import("../repl/ExampleShell"));

interface Props {
  /** Setup + ATTACH + query, run in order when the shell opens. */
  sql: string;
  worker: string;
  placement: string;
}

export default function WasmShellLauncher({ sql, worker, placement }: Props) {
  const btn = useRef<HTMLButtonElement>(null);
  const [target, setTarget] = useState<HTMLElement | null>(null);
  const [key, setKey] = useState(0);

  const reportSeed = useCallback((ok: boolean, ms: number) => {
    reportDemo({ worker, placement, surface: "shell" }, ok ? "ok" : "error", ms);
  }, [worker, placement]);

  const open = () => {
    const block = btn.current?.closest<HTMLElement>("[data-wasm-run], .lp-panel");
    const el = block?.querySelector<HTMLElement>(".wr-shell") ?? null;
    if (!el) return;
    trackOrchard("orchard_wasm_start", { worker, placement, surface: "shell" });
    el.hidden = false;
    setKey((k) => k + 1);
    setTarget(el);
    requestAnimationFrame(() => el.scrollIntoView({ behavior: "smooth", block: "nearest" }));
  };

  return (
    <>
      <button
        ref={btn}
        type="button"
        onClick={open}
        data-orchard-event="orchard_cta_click"
        data-orchard-cta="open_shell"
        data-orchard-worker={worker}
        data-orchard-placement={placement}
        className="inline-flex items-center gap-2 rounded-full border border-field-700/50 bg-white px-4 py-2 text-[14px] font-semibold text-field-700 transition hover:border-field-700 hover:bg-field-700/5"
      >
        <svg viewBox="0 0 256 256" width="16" height="16" aria-hidden="true" fill="currentColor">
          <path d="M216 40H40a16 16 0 0 0-16 16v144a16 16 0 0 0 16 16h176a16 16 0 0 0 16-16V56a16 16 0 0 0-16-16Zm0 160H40V56h176v144ZM80.8 106.6a8 8 0 0 1 11.3-11.3l32 32a8 8 0 0 1 0 11.3l-32 32a8 8 0 0 1-11.3-11.3L107.2 133Zm93.2 53.4a8 8 0 0 1-8 8h-32a8 8 0 0 1 0-16h32a8 8 0 0 1 8 8Z" />
        </svg>
        Open in SQL shell
      </button>
      {target &&
        createPortal(
          <Suspense fallback={<p className="text-[13px] text-soil-600">Loading the SQL shell…</p>}>
            <ExampleShell
              key={key}
              onSeedResult={reportSeed}
              extensionName="VGI"
              installSource="community"
              sql={sql}
              exampleId={`orchard-${worker}`}
              onClose={() => {
                target.hidden = true;
                setTarget(null);
              }}
            />
          </Suspense>,
          target,
        )}
    </>
  );
}
