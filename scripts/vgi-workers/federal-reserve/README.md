# Federal Reserve worker handoff

Four independent TypeScript workers are implemented and locally verified as of 2026-12-04. The waiting inventory entries, economy taxonomy and listing descriptions are prepared. All four repositories are now public under the `Query-farm` GitHub organization. Versioned releases, container images and hosted endpoints have not been published. Existing generated Orchard records and unrelated site edits were preserved.

| Project (sibling of this site) | Catalog | Included data | Unit tests | Metadata |
| --- | --- | --- | ---: | --- |
| `vgi-nyfed` | `nyfed` | SOMA, primary dealers, repo operations, ten SCE/household publication families | 39 | 100/100; zero findings |
| `vgi-philadelphia-fed` | `philadelphia_fed` | 162 SPF/RTDSM/Livingston/Tealbook entries; typed SPF responses | 36 | 100/100; zero findings |
| `vgi-fed-research` | `fed_research` | Fifteen regional research families; typed FRED-MD/QD panels and Cleveland nowcasts | 37 | 100/100; zero findings |
| `vgi-fed-payments` | `fed_payments` | 2020–2025 respondent/day/transaction files; 18 edition/level variable inventories | 37 | 100/100; zero findings |

Each README contains working attachment and query examples, source terms, attribution, revision semantics and maintenance commands. The generic publication readers preserve original headers, cells and missing codes; only the documented typed interfaces normalize observations. No field-by-field assertion that all these observations are absent from FRED is made. Restricted CCP and request-only survey microdata are excluded.

## Validation evidence

Every project passed `make check`, `make test-artifact`, `make smoke-live` and `make export-catalog`. This includes Biome, strict TypeScript, unit tests, stdio/launch/HTTP SQL tests, stock DuckDB assertions, metadata lint and an actual copied standalone binary launched outside its checkout. The twelve README SQL blocks also executed successfully against synthetic fixtures.

- Stock DuckDB **2.0.0**, signed Query Farm VGI extension **ebf28ead27**.
- Haybarn **2.0.1rc3**, engine **v2.0.1**, extension **9773130dde**.
- Each worker advertises **VGI 3.4.0**, measured with `vgi_protocols`; Orchard's real `from_dump` runtime guard accepted it.
- Starter: `Query-farm/vgi-starter-typescript`, commit `0df9d374915bde9ed9608b9cce1952443a203676`, template 1.4.1. Its unchanged SDK constraints resolve to `@query-farm/vgi` **0.52.1**, `@query-farm/vgi-rpc` **0.30.1**.
- Orchard: **50 tests passed**, `npm run check` reported **0 errors / 0 warnings** (51 existing hints), and `npm run build` plus postbuild passed.

Each worker's `validation/` holds the check log, summary with binary hash, actual stock/compiled/live/README query reports and verified catalog dump. Additional source probes cover all ten New York publication families, all fifteen regional families and five representative Philadelphia families. They inspect one linked file per family, not every historical release. Payment variable inventories record the reviewed source and member hashes for all eighteen edition/level combinations.

Local execution was macOS arm64. After repository publication, all ten GitHub CI jobs passed for each of the four repositories, including Linux/Windows SQL transports, Docker health, metadata, static checks and the compiled artifact. Exact commits and run URLs are recorded in `publication.json`. Cross-platform release artifacts and optional L3 AI review have not run.

## Staged Orchard records

`catalog.local.json` contains real local catalog data adapted using Orchard's existing `from_dump` and `merge_worker` functions, then checked against `workerRecordSchema`. Its `evidence` entries point to the originating dumps and hashes. Verification used synthetic fixtures; separate live reports exercise upstream data. The records explicitly have no release, image, Cloudflare URL or demo. Repository URLs now resolve to the published source repositories. Local paths are deliberate and must not be copied into the public catalog.

Regenerate after running `make export-catalog` in each sibling worker:

```sh
python3 scripts/vgi-workers/federal-reserve/prepare.py
node --import tsx scripts/vgi-workers/federal-reserve/validate.mjs
```

`prepare.py` writes only this staging directory. It refuses failed verification, metadata findings or missing measured protocol evidence. It does not write `catalog.generated.json`, `results.generated.json` or `orchard-hostable.json`.

For public catalog inclusion, publish versioned releases through the repositories' CI/release workflows, then use Orchard's normal inventory/harvest/merge process against those actual distributable artifacts. Confirm release installation, image availability if advertised, metadata and examples before publishing the resulting site. Hosted provisioning is a separate step; none was attempted here.

## Source findings to preserve

The New York source contains genuinely wide policy sheets and credit-access codebooks whose declared dimensions reach Excel's last column. The reader supports 16,384 columns within its existing 20-million-cell budget; regression tests cover far-right values and declared blank columns.

The reviewed 2025 payment CSV has 34,245 rows but 32,742 distinct `(id, diary_day, tran)` keys. Independent CSV inspection confirmed repeated source identifiers. The worker preserves every row and provides a content-version `record_id`; it does not silently deduplicate. Survey weights, the selected analytical population and join cardinality still require the edition codebook. Cross-edition variable presence is recorded without claiming semantic equivalence.
