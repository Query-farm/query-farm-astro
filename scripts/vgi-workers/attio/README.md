# Attio Orchard registration

The released connector is `Query-farm/vgi-attio`, catalog and slug `attio`,
version [v0.1.0](https://github.com/Query-farm/vgi-attio/releases/tag/v0.1.0).
Its Orchard page is generated at `/products/orchard/connectors/attio/`.

The inventory, Business & product apps category, CRM search aliases, icon and lead
SQL example live in the existing Orchard data files. The published image is
`ghcr.io/query-farm/vgi-attio-worker:0.1.0`, with Linux amd64 and arm64 images.
Hosted provisioning is separate; Attio is not in `orchard-hostable.json`.

## Release verification

The catalog was harvested from `github-auto://Query-farm/vgi-attio@v0.1.0`,
using Orchard's existing `fetch_github`, `from_dump`, `merge_worker` and
`apply_listing_facets` adapters. All existing worker records were preserved.
The release CI, signed platform binaries and container publication passed.

On 2026-12-06, the released binary passed 14 checks in stock DuckDB 2.0.1 with
VGI protocol 3.4.0, using a disposable fixture: the exact Orchard installation
recipe and relationship query, typed reads, empty objects, token redaction,
record and list INSERT/UPDATE/DELETE, NULL clearing, and readback after cleanup.
No live CRM credentials or data were used.

The public catalog contains parameterized functions and metadata tables.
Workspace-specific object and list tables require a token at attachment time;
their columns are not copied from the test fixture into the public reference.
The anonymous catalog's lint report differs from the worker's authenticated
fixture CI: empty workspace schemas and unavailable private agent graders cause
findings in the anonymous harvest. The credential-free executable example passes;
the authenticated worker metadata check scores 100/100.

## Refresh the listing

Use the normal inventory/GitHub harvest to obtain the latest published release,
then reverify that artifact on engine 2.0.1 / VGI protocol 3.4 and merge its catalog
through `scripts/vgi-workers/harvest.py`. Preserve existing records when refreshing
a single connector. Confirm the image is publicly pullable before advertising it.

`DISCOVERY_CREDENTIALS.attio` in `src/data/vgi-workers/index.ts` adds `TOKEN` to
installation recipes. Human and agent setup instructions explain that SQL secrets
created after attachment support parameterized functions only. Keep the
table-based showcase and its credential prerequisites aligned.

```sh
npm run test:orchard
npm run check
npm run build
npm run test:orchard-agent-docs
npm run check:orchard-releases
```

## Local development capture

For an unreleased worker checkout, the preparation script removes inherited
Attio credentials, measures the runtime and checks the fixture join and writes:

```sh
uv run --no-project --with haybarn==2.0.1rc3 --with 'vgi-lint-check>=2,<3' \
  python scripts/vgi-workers/attio/prepare.py
```

It writes ignored `*.local.json` files in this directory. Those local captures
contain machine paths and must not be copied into the public catalog.
