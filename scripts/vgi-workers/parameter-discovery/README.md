# VGI parameter discovery audit

Reviewed 2026-12-06. The released-catalog findings below are retained as the audit
baseline. The approved follow-ups have now been implemented in the adjacent
worker repositories and this website; validation and release details are recorded
below. These releases do not change the recorded harvested catalog snapshot;
a subsequent harvest remains a separate step.

VGI already has enum-like parameter hints. The gaps are inconsistent use of
those hints, missing links to value catalogs, and previously hidden website constraints. A VARCHAR without `choices` is not itself a
defect: identifiers, searches, URLs, dates, and composite expressions often need
different discovery mechanisms.

## What changed in ECB

The existing interface required callers to navigate
`datasets()` → `dimensions(flow)` → `codes(codelist, agency, version)`, then build
a positional SDMX key. The code-list agency and version are especially easy to
miss. The string argument descriptions provided examples but limited guidance.

The Python worker now adds:

```sql
SELECT dimension, position, code, name
FROM ecb.main.dimension_codes('EXR')
ORDER BY position, code;

SELECT code, name
FROM ecb.main.dimension_codes('EXR', dimension := 'CURRENCY')
WHERE name ILIKE '%dollar%'
ORDER BY code;
```

It follows each dimension's exact code-list ID, agency and version in one
`dataflow/{agency}/{flow}/{version}?references=all` metadata request. It preserves labels, descriptions,
parents and source attributes. Missing or ambiguous references fail explicitly;
unknown dimension names report the available names. Time and non-enumerated
dimensions have no code rows and remain visible through `dimensions()`.

Argument descriptions now identify the lookup function and result column, case
sensitivity, empty-string sentinels, language fallback, period syntax and timestamp
examples. Period syntax also appears as a declared VGI pattern. The README walks
from choosing a dataset to finding actual series and retrieving observations.
Existing function names and VARCHAR signatures remain compatible.

Code-list membership does **not** establish that a combination exists or has
observations in a requested period. Use `series(flow, key)` to inspect published
combinations. Output caps can truncate discovery results. These distinctions
matter for any proposed dropdown or autocomplete. ECB documents key positions,
wildcards and alternatives in its [data examples](https://data.ecb.europa.eu/help/api/data-examples)
and versioned structures in its [metadata API](https://data.ecb.europa.eu/help/api/metadata).

The new function is available in ECB `v0.3.0`, but is not part of the website's
harvested `v0.2.0` catalog. Reharvest the release before advertising the function
in that catalog. The generated release catalog was not edited.

## Scope and reproducibility

The input is the catalog generated at `2026-12-06T19:58:36.084969+00:00`:
229 workers, 5,102 function declarations, and 12,350 string-bearing argument
declarations (11,986 plain VARCHAR plus 364 containing VARCHAR, principally
lists). Of these, 1,325 declare `choices`. Counts include repeated arguments
across functions and overloads; they are not counts of distinct domains.

[scan.json](scan.json) records the input SHA-256, counts and complete candidate
queue. Reproduce it from the website repository root:

```sh
python3 scripts/vgi-workers/audit-parameter-discovery.py \
  --output scripts/vgi-workers/parameter-discovery/scan.json
```

The scanner examines all declarations without loading workers or calling APIs.
It checks explicit choices, prose mentions of local lookup objects, likely
selectors and finite-value language. It groups identical argument descriptions
while retaining the function occurrences. It produced **193 review groups in
73 workers**, representing 374 argument occurrences. These are candidates, not
73 confirmed defective workers. Free-text semantics, indirect function-level
documentation, aliases, partial catalogs, and descriptions truncated by the
harvest require manual review. The scan also misses domains whose names do not
match its selector vocabulary.

The 12 worker findings below were reviewed against the harvested declarations
and source files from the corresponding release tags using local `git show`.
Source links are pinned to those tags. Other workers were not executed; this is
an interface audit, not a live-provider compatibility test.

## Confirmed worker findings

### Fixed choices exist but are not published as constraints

| Worker / release | Affected input and evidence | Recommended change |
| --- | --- | --- |
| `vgi-cloudflare` `v0.2.1` | `magic.filters.mode` and `magic.tcp_flow_protection_filters.mode` document `enabled`, `disabled`, `monitoring` but lack choices. `magic.resources.order_by`, `onramps.order_by` and `providers.order_by` likewise list finite sets only in prose. [Generated descriptors](https://github.com/Query-farm/vgi-cloudflare/blob/v0.2.1/vgi_cloudflare/resources_generated.json#L23287) omit `choices` for these inputs, although the runtime supports them. | Add reviewed source overrides or improve upstream-schema extraction; preserve the empty default for omitted optional filters. Do not infer exhaustive enums automatically from arbitrary prose. |
| `vgi-scikit-bio` `v0.4.1` | `alignment.pairwise_align_nucleotide.mode` and `pairwise_align_protein.mode` accept only `global`/`local`; `stats.mantel.method` accepts only `pearson`/`spearman`. Both are checked in bind code, but their argument declarations lack choices. [Alignment](https://github.com/Query-farm/vgi-scikit-bio/blob/v0.4.1/vgi_scikit_bio/alignment.py#L204), [Mantel](https://github.com/Query-farm/vgi-scikit-bio/blob/v0.4.1/vgi_scikit_bio/distance_stats.py#L292). | Declare `Arg(choices=...)` using the existing accepted sets. This adds discoverability without changing accepted values. |
| `vgi-pysal` `v0.2.1` | The shared `transform` argument occurs in nine functions. Its description lists `r`, `b`, `o`, `d`, `v`, but the [implementation](https://github.com/Query-farm/vgi-pysal/blob/v0.2.1/vgi_pysal/spatial_weights.py#L50) also accepts `row`, `binary`, `original`, case variants and surrounding whitespace. | Publish canonical values and aliases, with normalization semantics. A naive five-value `choices` constraint would break currently accepted inputs; resolve that compatibility issue before adding strict choices. |

### Users cannot enumerate the relevant domain directly

| Worker / release | Affected input and evidence | Recommended change |
| --- | --- | --- |
| `vgi-open-meteo` `v0.5.0` | Forecast and historical functions take `model`; ensemble, climate and previous-run functions take comma-separated `models`. [Declarations](https://github.com/Query-farm/vgi-open-meteo/blob/v0.5.0/src/functions.ts#L278) give examples/defaults, but the catalog has no model-discovery function. A syntactically valid model need not be supported by a particular endpoint. | Add endpoint-scoped model discovery with labels, supported products and freshness. Until then, link each argument to the exact provider model reference. Do not share one global enum across incompatible endpoints. |
| `vgi-un` `v0.2.0` | `population.data.variants` accepts IDs or `all`, but the schema exposes only indicator and location catalogs. The [argument](https://github.com/Query-farm/vgi-un/blob/v0.2.0/src/un_worker/population.py#L294) does not explain how to obtain variant IDs. Output variant labels do not supply an ID lookup. | Add a `population.variants` lookup with IDs and labels, and document any indicator dependency, default median behavior and `all`. |
| `vgi-bls` `v0.2.0` | `latest.series_id` and `series/observations.series_ids` require prior knowledge. `popular_series()` is explicitly [not exhaustive](https://github.com/Query-farm/vgi-bls/blob/v0.2.0/src/bls_worker/functions.py#L378); `series()` requires IDs before it returns metadata. `survey` also lacks a direct `surveys()` pointer. | Link arguments to `surveys()` and `popular_series()` as starting points, clearly label their coverage, and provide survey-specific series search/catalog access or precise official catalog links. Do not present popular IDs as all valid IDs. |
| `vgi-tiktoken` `v0.5.0` | `model` accepts names/encoding aliases and maps unknown names to NULL. `encoding_for_model()` itself needs a name; there is no enumeration function. The worker bundles [five encoding families and aliases](https://github.com/Query-farm/vgi-tiktoken/blob/v0.5.0/crates/tiktoken-worker/src/tiktoken.rs#L40). | Add an encoding catalog and model-prefix/alias guidance based on the installed tokenizer. Preserve unknown-model NULL behavior; a restrictive enum on a per-row scalar would change it. |

### Lookup exists, but guidance or coverage is incomplete

| Worker / release | Affected input and evidence | Recommended change |
| --- | --- | --- |
| `vgi-boj` `v0.2.0` | `database` describes only examples. `datasets()` returns [curated starting points](https://github.com/Query-farm/vgi-boj/blob/v0.2.0/src/boj_worker/functions.py#L300), while the official manual lists other accepted codes. | Link `database` to `datasets().database`; label the catalog as partial and link the complete source. Avoid constraining it to the curated examples. |
| `vgi-treasury` `v0.2.0` | `records.endpoint` points to `fields()`, which itself needs an endpoint. `datasets()` contains useful but [non-exhaustive curated endpoints](https://github.com/Query-farm/vgi-treasury/blob/v0.2.0/src/treasury_worker/functions.py#L367). | Point both endpoint arguments to `datasets().endpoint` and the complete provider catalog. Link `filters_json` and `sort_fields` to the chosen endpoint's field metadata. |
| `vgi-nws` `v0.6.0` | `alerts.event` and `alerts_at.event` give one example; [alert_types()](https://github.com/Query-farm/vgi-nws/blob/v0.6.0/src/weather.ts#L216) already enumerates the labels. The [shared argument](https://github.com/Query-farm/vgi-nws/blob/v0.6.0/src/weather.ts#L150) does not link to it. | Point the alert arguments to `SELECT event FROM nws.main.alert_types()`. Do not apply this vocabulary to storm-report event descriptions, which come from a different source. |
| `vgi-nfl` `v0.3.1` | `team` inputs use ESPN or nflverse abbreviations. The catalog has an ESPN `teams` table, while the [shared nflverse description](https://github.com/Query-farm/vgi-nfl/blob/v0.3.1/vgi_nfl/nflverse_functions.py#L31) uses `LA`/`WAS`; ESPN examples use `LAR`/`WSH`. | Link each input to the appropriate vocabulary and expose the alias mapping, including historical codes. A link to the current ESPN table alone cannot describe all nflverse inputs. |
| `vgi-eia` `v0.2.1` | `observations.facets_json` shows `stateid`/`sectorid` examples but does not link their names and values to discovery. [facets() and facet_values()](https://github.com/Query-farm/vgi-eia/blob/v0.2.1/src/eia_worker/functions.py#L579) already provide the needed route-dependent information. Other arguments correctly point to `routes()`, `measures()` and `frequencies()`. | Put `facets(route)` → `facet_values(route, facet)` directly in the JSON argument description and add a worked discovery example. This is a documentation gap, not a missing API. |

## Website follow-up implemented

[CatalogArguments.astro](../../../src/components/orchard/CatalogArguments.astro)
now displays choices, ranges and patterns alongside argument descriptions. Empty
strings are shown as `''`, string literals are quoted, and long lists expand after
12 values. Each overload has its own argument section. Both inline and lazy-loaded
catalog bodies use the same component. The schema explicitly types these metadata
fields, retaining passthrough support for the rest.

The four browser checks use real released FRED, ECB, ASN.1 and Cloudflare catalog
entries: mobile wrapping, empty choices, bounds, regex text, long lists, distinct
overloads and styled lazy fragments. The earlier concern about the legacy native
harvester's reduced argument records remains separate; no generated release catalogs
were rewritten to advertise unpublished worker changes.

## Approved follow-ups implemented

All paths below are relative to the Development directory containing this repository.
Existing worker languages are preserved. Upstream release commits were incorporated
before pushing; this work introduces no independent SDK or lockfile upgrades.

| Step | Source changes |
| --- | --- |
| #1 | `query-farm-astro`: argument hints and separate overload sections, described above. |
| #3 | `vgi-open-meteo`: `open_meteo.main.models` view, scoped by `function_name`, with ids, labels, default selectors, provider notes and snapshot provenance. Arguments link to it. |
| #3 | `vgi-un`: live, keyless `un.population.variants` table with ids, names, descriptions and nullable uncertainty; `data.variants` links to it and explains global coverage and default/all behavior. |
| #3 | `vgi-tiktoken`: `tiktoken.main.encodings`, generated from the resolver's encoding/alias registry; model argument docs link to it. Unknown-model NULL behavior is preserved. |
| #4 | `vgi-nws`, `vgi-eia`, `vgi-boj`, `vgi-treasury`, `vgi-bls`: consuming arguments link to the relevant lookup and output column. README examples show discovery, and curated/partial catalogs are labeled with provider links. |
| #4 | `vgi-nfl`: ESPN arguments point to `teams.team_abbreviation` and list implemented aliases, including historical codes. NFLverse arguments explain the different vocabulary and how to discover season/dataset-specific codes. |
| #2 | `vgi-scikit-bio`: alignment mode and Mantel method publish their already-enforced finite choices. |
| #2 | `vgi-cloudflare`: operation-scoped generator overrides for two Magic filter modes and three Magic Cloud sort fields; regenerated choices are narrowly applied to the manifest. Explicit upstream enums take precedence. Empty string remains the unset default. |
| #2 | `vgi-pysal`: `pysal.main.weight_transforms` publishes all eight accepted spellings and normalized codes from the runtime map. Shared argument docs explain aliases, case folding and trimming, without introducing a breaking strict enum. |

Open-Meteo is a documented-selector snapshot, **not a runtime allowlist**. Its
refresh script takes a pinned `open-meteo-website` commit and parses literal data
without executing upstream source. Current snapshot:
`c312c7edfc1558888bdccad5a0a683d66ae07f1d`, retrieved 2026-12-06. Forecast and
previous-runs share the provider's selector list; archive, ensemble and climate
have separate lists. Provider notes identify discontinued products. A listed
model does not guarantee data for every location, date or output variable.

Example discovery queries after attaching the local workers:

```sql
SELECT model_id, name, notes FROM open_meteo.main.models
WHERE function_name = 'historical_hourly' ORDER BY model_id;
SELECT variant_id, name, description FROM un.population.variants ORDER BY variant_id;
SELECT encoding, aliases, is_default FROM tiktoken.main.encodings ORDER BY encoding;
SELECT input_value, transform_code FROM pysal.main.weight_transforms ORDER BY input_value;
```

### Validation of the follow-ups

SQL assertions below ran through Haybarn 2.0.1rc3. NWS, EIA, BoJ,
Treasury and BLS also passed their stock DuckDB 2.0.0 checks using VGI
`ebf28ead27` from `query_farm` on `osx_arm64`. ECB and those five workers passed
`make check` again after incorporating upstream release commits.

| Checkout | SDK | Checks and result |
| --- | --- | --- |
| Website | Astro project dependencies unchanged | `npm run check`: zero errors/warnings; `npm run test:orchard`: 52 passed; Playwright parameter-hints suite: 4 passed. |
| Open-Meteo | TypeScript 0.52.4 | `make check`: 35 unit tests; 68/68/69 SQL assertions over stdio/launch/HTTP in the original working tree. The committed tree was then tested separately without the user's unfinished endpoint: typecheck, 35 unit tests and 67/67/68 SQL assertions passed. Six live weather files intentionally skipped by the existing offline gate. |
| UN | Python 0.55.2 | `make check`: 18 unit tests, 187/187/150 SQL assertions, metadata 100/100 with no findings. Separate live stock DuckDB query returned 21 variants and verified id 4 = Median. |
| tiktoken | Rust 0.53.2 | `make lint test`: clippy/fmt, 25 Rust tests and 111 SQL assertions; encoding names and aliases round-trip through text functions. Metadata: 100/100, zero findings, L2. |
| NWS | TypeScript 0.52.3 | `make check`: 64 unit tests; 1101/1101/1070 SQL assertions; metadata and stock DuckDB passed. |
| EIA | Python 0.55.2 | `make check`: 111 unit tests; 155/155/119 SQL assertions; metadata and stock DuckDB passed. |
| BoJ | Python 0.55.2 | `make check`: 87 unit tests; 125/125/89 SQL assertions; metadata and stock DuckDB passed. |
| Treasury | Python 0.55.2 | `make check`: 98 unit tests; 146/146/110 SQL assertions; metadata and stock DuckDB passed. |
| BLS | Python 0.55.2 | `make check`: 90 unit tests; 161/161/125 SQL assertions; metadata and stock DuckDB passed. |
| NFL | Python 0.55.2 | `make check`: 176 unit tests (6 existing deselections); 11/11/12 SQL assertions. |
| scikit-bio | Python 0.55.2 | CI static checks, 101 unit tests; 151 SQL assertions on each of stdio and HTTP. SQL tests inspect choices and reject invalid values. |
| Cloudflare | Python 0.55.2 from upstream | An isolated checkout excludes unfinished analytics work. Static checks and 102 unit tests passed; 107/107/110 SQL assertions passed over stdio/launch/HTTP, with two credential-gated live files skipped. Five generator tests check upstream-enum precedence and preservation of the empty default. The structural metadata gate passes after removing the three waivers made obsolete by these choices. |
| PySAL | Python 0.55.2 on current `main` | Release preparation moved the discovery change onto the already-updated main branch. `make check`: static checks and 80 unit tests passed; Haybarn 2.0.1rc3: 130 SQL assertions in eight files passed. The metadata baseline gate reports no new findings. |

**PySAL compatibility resolved for release:** initial validation used the existing
`init-vgi-pysal` checkout, whose lock still used protocol 1.0.0 and could not attach
to the current engine. The repository's main branch already contained the SDK and
Python migration. The discovery commit was applied there for `v0.3.0`, preserving
that branch's dependency versions, and passed the SQL suite above. The new view's
metadata also includes a discovery task and grader. The original development
checkout and its unrelated changes were left intact.

Test-tool repairs were limited to selecting the project Python for isolated
pydoclint (Python 3.14 syntax and conflicting docstring-parser packages) and making
scikit-bio's SQL harness load `httpfs` and fail transport errors instead of silently
skipping every HTTP test. Existing user work in Open-Meteo, Cloudflare, PySAL and
the website was preserved and excluded from the commits. Open-Meteo's local
catalog assertions also account for the user's existing `previous_runs_hourly_range`
function; those adjustments remain uncommitted with that function.

## Releases

The parameter-discovery changes are included in these worker releases:

| Worker | Release |
| --- | --- |
| `vgi-ecb` | [v0.3.0](https://github.com/Query-farm/vgi-ecb/releases/tag/v0.3.0) |
| `vgi-open-meteo` | [v0.6.0](https://github.com/Query-farm/vgi-open-meteo/releases/tag/v0.6.0) |
| `vgi-un` | [v0.3.0](https://github.com/Query-farm/vgi-un/releases/tag/v0.3.0) |
| `vgi-tiktoken` | [v0.6.0](https://github.com/Query-farm/vgi-tiktoken/releases/tag/v0.6.0) |
| `vgi-nws` | [v0.6.2](https://github.com/Query-farm/vgi-nws/releases/tag/v0.6.2) |
| `vgi-eia` | [v0.2.3](https://github.com/Query-farm/vgi-eia/releases/tag/v0.2.3) |
| `vgi-boj` | [v0.2.2](https://github.com/Query-farm/vgi-boj/releases/tag/v0.2.2) |
| `vgi-treasury` | [v0.2.2](https://github.com/Query-farm/vgi-treasury/releases/tag/v0.2.2) |
| `vgi-bls` | [v0.2.2](https://github.com/Query-farm/vgi-bls/releases/tag/v0.2.2) |
| `vgi-nfl` | [v0.3.2](https://github.com/Query-farm/vgi-nfl/releases/tag/v0.3.2) |
| `vgi-scikit-bio` | [v0.4.2](https://github.com/Query-farm/vgi-scikit-bio/releases/tag/v0.4.2) |
| `vgi-cloudflare` | [v0.2.2](https://github.com/Query-farm/vgi-cloudflare/releases/tag/v0.2.2) |
| `vgi-pysal` | [v0.3.1](https://github.com/Query-farm/vgi-pysal/releases/tag/v0.3.1) |

New lookup catalogs use minor versions; parameter hints and documentation fixes
use patch versions. Releases follow each repository's existing distribution
workflow: GitHub assets where configured, and versioned container images.

PySAL `v0.3.1` supersedes `v0.3.0`: the initial image workflow passed its builds
but skipped manifest publication when reusing prior CI. The patch makes that
final job run after successful builds and retains its cancellation/failure gate.

## Which mechanism to use

| Parameter domain | Appropriate contract |
| --- | --- |
| Small, stable, closed set | VGI `choices` plus descriptions of meanings; validate at bind for constant arguments. |
| Current IDs maintained by a provider | A table or lookup function with value and label, linked from the consuming argument. Include scope, version and whether the list is exhaustive. |
| Values dependent on other arguments | A lookup accepting those dependencies: ECB flow → dimension → code, EIA route → facet → value. |
| CSV lists, SDMX keys, JSON filters | Document the grammar and discover each component's domain. A whole-string enum does not express combinations. |
| Open text, URLs, dates, timestamps | Examples and format constraints; validate semantics separately. A regex does not prove that a resource exists. |
| Aliases, case folding or sentinel values | Publish normalization and default/empty/NULL behavior; strict choices must preserve the existing accepted language. |

PostgreSQL supports named enums in function definitions and exposes values via
`enum_range(NULL::type)` and `pg_enum`. It describes enums as static sets, with
schema changes needed to evolve them. [PostgreSQL enum types](https://www.postgresql.org/docs/current/datatype-enum.html),
[enum functions](https://www.postgresql.org/docs/current/functions-enum.html).
DuckDB likewise supports enums and
`SELECT enum_range(NULL::mood)`. [DuckDB enum types](https://duckdb.org/docs/current/sql/data_types/enum).
These are a good model for closed domains, but do not capture live, versioned,
dependent ECB metadata or SDMX wildcard expressions.

The installed ECB SDK, `vgi-python 0.55.2`, already supports `Arg(choices=...)`,
`pattern`, and numeric bounds. SQL consumers can inspect them without replacing
VARCHAR with a database-specific enum:

```sql
SELECT function_name, arg_name, arg_description,
       arg_choices, arg_range, arg_pattern
FROM vgi_function_arguments(catalog := 'ecb')
ORDER BY function_name, arg_name;
```

For a future protocol/SDK extension, standardize a **discovery reference** that
names a lookup object, value/label columns, input-argument mappings, completeness
and freshness. Keep it separate from strict `choices`: suggested values and
accepted values are different contracts. Do not execute arbitrary SQL embedded
in third-party metadata automatically. This is a proposal, not an existing SDK
field or a new private metadata tag shipped by this change.

## Validation and next steps

ECB keeps its existing Python starter and SDK pin. Validation uses offline
fixtures and the real VGI extension: unit tests, SQLLogicTests over stdio, launch
and HTTP, metadata assurance, stock DuckDB 2.0.0 over stdio/authenticated HTTP,
and a separate six-query smoke test against the official ECB API. The new SQL
checks verify both code discovery and visibility of argument hints.

Completed results on macOS ARM64:

| Check | Result |
| --- | --- |
| `make check` | Passed, including formatting, Ruff, strict mypy and pydoclint. |
| Unit tests | 82 passed. |
| Haybarn `2.0.1rc3` SQLLogicTests | Stdio: 162 assertions; launch: 162; HTTP: 126. No skipped test files. |
| Metadata lint | 100/100, zero findings, L2 behavioral assurance. No L3 agent review was run. |
| Stock DuckDB `2.0.0`, VGI `ebf28ead27` | 21 stdio checks and 23 authenticated HTTP checks passed against fixtures. |
| `make smoke-live` | Six checks passed against the official ECB API, including exact USD code-list discovery. |

The resolved SDK is `vgi-python 0.55.2`. The existing starter is
`Query-farm/vgi-starter-python` 1.3.0, recorded revision
`9cca9105474d6e0052b8e343c8ea21f3d1a7503c`; it was not reinitialized.
The tested local attachment and representative lookup are:

```sql
ATTACH 'ecb' (TYPE vgi,
  LOCATION '/Users/rusty/Development/vgi-ecb/.venv/bin/vgi-ecb-worker');

SELECT dimension, position, code, name
FROM ecb.main.dimension_codes('EXR', dimension := 'CURRENCY')
WHERE code = 'USD';
-- Live result: CURRENCY | 2 | USD | US dollar
```

Two existing local tooling problems were repaired: `pydoclint` now runs under
the project's Python 3.14 interpreter, and `make tools` ensures the configured
Haybarn runner version is installed instead of retaining an older executable.
The worker SDK and lockfile were not upgraded.

The approved renderer, lookup and argument-documentation changes are recorded
above. The broader prevention rule remains outstanding. Before making a general
linter rule, retain negative examples: searches, arbitrary URLs, SQL/filter text, and partial
catalogs must not be rejected for lacking enums. The automated queue contains
such false positives (for example S3 endpoint URLs and Cloudflare tag/URL lists).

## Website release refresh

The 13 released workers above have now been reverified on engine 2.0.1 / VGI
protocol 3.4 and merged into the website catalog through the existing harvest
adapters. [website-refresh.json](website-refresh.json) records the previous and
new tags, runtime evidence, and dump hashes. All 220 other worker records were
preserved; all 233 release pins matched GitHub at validation.

The hosted Open-Meteo service was also deployed from the unchanged `v0.6.0` tag.
A live SQL query against `https://open-meteo.vgi.query.farm` returned model
selectors for nine endpoint functions, including seven `climate_daily` models.
The evidence file records the source commit and Cloudflare deployment version.
