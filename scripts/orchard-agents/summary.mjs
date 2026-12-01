import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const median = numbers => {
  if (!numbers.length) return null;
  const sorted = numbers.toSorted((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};
export function summarize(report) {
  const conditions = Object.fromEntries(['baseline', 'agent'].map(condition => {
    const rows = report.runs.filter(r => r.condition === condition);
    const pending = rows.filter(r => typeof r.review?.successful !== 'boolean').length;
    const successful = rows.filter(r => r.review?.successful === true).length;
    return [condition, { runs: rows.length, pendingReview: pending, successful,
      successRate: pending || !rows.length ? null : successful / rows.length }];
  }));
  const pairs = new Map();
  for (const run of report.runs) {
    const key = `${run.task}:${run.attempt}`;
    const pair = pairs.get(key) ?? {};
    if (pair[run.condition]) throw new Error(`Duplicate condition for ${key}; retain retries as separate attempts`);
    pair[run.condition] = run;
    pairs.set(key, pair);
  }
  const successfulPairs = [...pairs.values()].filter(p => p.baseline?.review?.successful === true && p.agent?.review?.successful === true);
  const paired = Object.fromEntries(['seconds', 'documentRequests', 'deliveredBytes'].map(metric => {
    const eligible = metric === 'seconds' ? successfulPairs.filter(p =>
      p.baseline.latencyComparable !== false && p.agent.latencyComparable !== false) : successfulPairs;
    return [metric, { matchedPairs: eligible.length,
      baselineMedian: median(eligible.map(p => p.baseline[metric])), agentMedian: median(eligible.map(p => p.agent[metric])),
    }];
  }));
  return { conditions, bothSuccessfulPairs: successfulPairs.length, paired,
    scope: 'Reviewed documentation tasks; consult each review.reviewer for attribution. Rates remain null until every recorded run in a condition is reviewed. Completion rates retain infrastructure failures. Efficiency compares only matched pairs successful in both conditions; latency also excludes pairs flagged for transport/runtime errors. Raw reported token usage remains in the run report; no dollar cost or statistical reliability claim is inferred.' };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!process.argv[2]) throw new Error('Usage: node scripts/orchard-agents/summary.mjs path/to/report.json');
  console.log(JSON.stringify(summarize(JSON.parse(await readFile(process.argv[2], 'utf8'))), null, 2));
}
