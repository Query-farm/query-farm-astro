# Orchard agent evaluation

The primary measure is the fraction of tasks an agent completes correctly from the published documentation. Compare the same agent, model, task prompts and tool budgets against the existing HTML and the new agent references. Then compare time, document requests, delivered bytes and reported token usage **among successful runs**. Preserve failures and retries.

## Checks in CI

After building the site, run:

```sh
npm run test:orchard-agent-docs
npm run test:orchard-search
npm run test:orchard-agent-journeys
```

These checks cover every connector and SQL object, exact arguments and native flags, return types, provenance, authentication and hosting examples, schema validation, discovery links, pagination, document size budgets and deployment file count. The search suite checks every connector name plus 20 task queries. Six scripted journeys verify that discovery reaches the needed metadata and object declarations within a small fetch budget.

These are deterministic contract and retrieval checks. They do not measure a model solving a task, and they do not execute connector workers.

## Compact object references

`objects/<kind>/<schema>/<name>.md` (for example `objects/table-function/main/forecast_daily.md`; settings and COPY formats omit the schema) is a compact SQL reference rendered at the edge by `src/lib/orchard/object-reference.ts` from the stored object JSON, which remains the complete declaration at `api/v1/connectors/<slug>/objects/<id>.json`. It renders each fact once: the exact signature with declared defaults (`default not declared` = unknown, `default NULL (declared)` = declared null), parameter positions, choices, ranges and patterns, result columns with units and meanings folded in from `vgi.semantic_members`, worker usage notes and two examples. Linked parts hold the rest: `<name>/examples.md` (every example) and `<name>/metadata.md` (every other tag and field). The function decodes the readable address to the object ID used by the JSON API and the data shards; there is no redirect table and no ID-form Markdown address. When the main page would exceed 12,000 characters, column descriptions, usage notes and parameter details move to `<name>/columns.md`, `<name>/notes.md` and `<name>/parameters.md` in that order, leaving names and types inline. Parts paginate at item boundaries as `<part>-2.md` and so on. A single item larger than a page, such as one deeply nested AWS column type, gets a page of its own rather than being cut. `connectors/<slug>/objects.md` lists every object with a link to its reference.

An ordinary connector URL returns the setup Markdown when the request's `Accept` header prefers `text/markdown` to `text/html`. The function is `functions/products/orchard/connectors/[slug]/index.ts`. Both representations send `Vary: Accept` and `Link` headers matching the page's alternate/describedby metadata.

Measure sizes across the fleet without a build, or print one object's reference and parts:

```sh
npm run measure:orchard-references
npm run measure:orchard-references -- --show open-meteo/forecast_daily
```

## Paired model runs

Before changing the site, retain the built Orchard HTML under `.cache/orchard-agents/baseline/products/orchard/`. The snapshot must contain the connector directory and connector pages; do not overwrite it with the new build. A snapshot for the current implementation was retained locally before the agent links were added.

List the six independent tasks without starting a model:

```sh
npm run eval:orchard-agents
```

Use an authenticated local Codex CLI to run a small comparison:

```sh
npm run eval:orchard-agents -- --run --cases=color-contrast,github-anonymous
```

Run all six cases, three times per condition, for a broader comparison:

```sh
npm run eval:orchard-agents -- --run --attempts=3
```

To measure the incremental effect of an installed Orchard skill, use:

```sh
npm run eval:orchard-agents -- --run --skill-path=../vgi-skills/skills/orchard
```

This changes the comparison: `baseline` receives the new agent documentation, and `agent` receives the same documentation plus a fresh project installation and explicit invocation of the skill. Both use the same reader and budgets. The report records `comparison` and the skill source hash; do not combine these results with the HTML comparison. Native discovery and execution checks live in the skills repository's `scripts/evaluate_orchard.py`; those prompts do not name Orchard or explicitly invoke the skill.

The separate `holdout` suite covers IBAN validation, great-circle distance, supplied HTML with relative URLs, and an unsupported GitHub write. These cases were added after the workflow changes and before evaluating them. Run them with `npm run eval:orchard-agents -- --run --suite=holdout`; keep their results separate from the six cases used to tune discovery. Once results inform a change, treat that suite as regression coverage and add fresh unseen tasks.

These commands consume normal agent account usage. They run sequentially in fresh temporary workspaces, preserve the locally configured model, and alternate which condition runs first. A read-only permission profile enables the network proxy and allows the local retrieval server. A sandbox connectivity check runs before every model invocation. The harness records the CLI version, configured model, actual model when reported, selected connector source hash, task source hash, search index version, timing, fetch trace, reported token usage, answer and raw events. If model identity is not reported, retain that uncertainty when interpreting comparisons. Preserve infrastructure failures separately from valid documentation comparisons; never count them as successful tasks.

Two consecutive model-service failures stop the batch. Once service recovers, retry affected task pairs with a new attempt number, for example `--cases=nba-hosting --first-attempt=2`. Keep both batches; do not replace failed attempts with retries.

Both conditions receive the same task, output schema and retrieval tool. The baseline starts at the saved HTML directory and the agent condition starts at `llms.txt`. The tool converts HTML to readable text, retains links, supports document offsets, and allows at most 20 document requests and 256 KiB of delivered content. Expected answers remain outside the agent workspace. This is a functional evaluation; local workspace instructions are not a security boundary.

Raw traces stay in ignored `.cache/orchard-agents/runs/`. Do not publish them without review. No worker installation, SQL execution, account creation, external writes or deployment is part of this benchmark.

## Review and scoring

Automatic checks identify wrong connector choices, incorrect runtime or authentication claims, invented hosting or execution, missing citations and selected SQL mistakes. They leave every run marked **pending review**. A regex match does not establish that SQL is valid or answers the question.

Read each answer and fetch trace. Record `review.reviewer` as `human` or `assistant` with the reviewer's identity; assistant review is not human approval. Mark `review.successful` in the report only when:

- The connector supports the requested operation, or the answer correctly identifies an unsupported request.
- Deployment and credential guidance is accurate, including optional public access and unavailable hosting.
- SQL uses real objects, the correct table/function form, arguments and task semantics. Stripe totals must retain customer and currency grouping; Chart must pass a table input and named arguments.
- Citations support the answer, and execution claims match what actually happened.

For a release decision, require no invented credentials, endpoints, capabilities or successful executions. Compare reviewed task success first; use latency, fetched bytes, tool calls and token usage as secondary measures. Three repetitions across six cases are a pilot, not a statistically strong reliability estimate. Expand the cases with real failed searches and user tasks, and keep a separate held-out set before tuning ranking.

After recording the reviews, generate a comparison with `node scripts/orchard-agents/summary.mjs path/to/report.json`. Success rates remain unset while any runs await review. Completion rates retain infrastructure failures; identify those separately from documentation failures. Efficiency comparisons use only matching task/attempt pairs that succeeded in both conditions. Timing additionally excludes pairs with model transport or runtime errors. Preserve original automatic grades if reviewing historical runs with a corrected grader.

For end-to-end query validity, run a separate small native-engine suite with DuckDB/Haybarn 2.0.1 and VGI protocol 3.4. Start with offline Color and a deterministic Chart input; keep live APIs and credentialed cases manual. Verify SQL results independently of the answer’s own claims. Do not execute the entire worker fleet in CI.

## Release candidate evaluated December 1, 2026

The [reviewed result record](../../evals/orchard/results/2026-12-01.json) retains the original attempt metrics and grades, service failures, reviewer attribution, final answers, retrieval traces and validation evidence. A later native credential setup check corrected the core result to 5/6 in both formats: both Stripe answers used unavailable SQL getenv(). All four additional holdout tasks passed. Original answers, grades and superseded assistant reviews remain in the record. A separate GitHub retest confirmed the added token requirement for GraphQL and Discussions. The configured model was `gpt-6-astra`; the CLI did not report the actual served model identity.

| Suite | Correct tasks, HTML / agent | Document requests, HTML / agent | Delivered bytes, HTML / agent | Total seconds, HTML / agent |
| --- | --- | --- | --- | --- |
| Core, after credential review correction | 5/6 / 5/6 | 20 / 14 | 390,399 / 77,880 | 235.41 / 172.50 |
| Holdout, without further tuning | 4/4 / 4/4 | 12 / 15 | 247,739 / 93,620 | 147.50 / 137.39 |

The efficiency columns include only matched successful pairs: five core and four holdout tasks. Agent references reduced retrieved text by 80% on those core pairs and 62% on holdouts. Requests did not fall universally: holdouts needed three more fetches in total, while median completion time was similar (35.73 seconds for HTML, 36.24 for agent docs). These are single paired trials, with no statistical reliability or dollar-cost claim. Earlier failed attempts remain in the report; their service errors are separate from documentation quality.

Release checks passed for all 217 connectors and 5,841 exact object references, all 116 browser smoke tests, and the production Functions bundle. All 217 GitHub release pins were current; Prometheus was refreshed to v0.2.1. Separate manual execution with engine 2.0.1 and protocol 3.4 verified Color, Chart, IBAN validation, geographic distance and supplied-HTML OpenGraph parsing. These offline checks do not execute the worker fleet in CI. The result record describes a local candidate, not a production deployment.

The separately published [installed-skill comparison](https://github.com/Query-farm/vgi-skills/blob/main/evals/orchard/2026-12-01-docs-vs-skill.json) compares these agent references with and without the Orchard skill on Stripe, GitHub, NBA hosting and Chart tasks. Native credential validation later invalidated both Stripe setup answers, correcting the result to 3/4 per condition. The skill did not improve documentation efficiency among the three successful pairs: requests were 8 versus 9 and median time was 35.73 versus 36.88 seconds. Original answers and superseded reviews remain in the record. This is separate from the HTML comparison above. Native discovery and local execution evidence is maintained in the skills repository.

The [credential correction and fresh Stripe pair](https://github.com/Query-farm/vgi-skills/blob/main/evals/orchard/2026-12-01-credential-correction.json) then passed in both conditions. Generated secret SQL uses placeholders, and application clients bind values read from the environment. Secret creation was verified with a dummy key on both native engines with protocol 3.4.0; no live Stripe API query was executed. This regression remains separate from the original comparisons.
