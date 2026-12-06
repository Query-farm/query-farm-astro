# SpecStream Orchard registration

Status on 2026-12-06: prepared locally; not published. The worker repository
`Query-farm/vgi-specstream` and its release are private. The public connector URL
`https://query.farm/products/orchard/connectors/specstream/` currently returns 404.

Anonymous container access also returns HTTP 401.

The inventory entry, News/social/research category, search aliases, icon,
description and lead SQL query are prepared on `codex/specstream-orchard`.
The page is not in `catalog.generated.json`; the normal harvest correctly skips
private repositories. No production hosting availability is claimed.

## Verified release

The downloaded macOS ARM64 executable from v0.1.0 was attached through Haybarn
2.0.1rc3 (engine 2.0.1, VGI extension 9773130dde), advertising VGI protocol 3.4.0.
Its catalog contains four table functions and the `api_key` and `secret_name`
attach options. The metadata score is 100/100. The credential-free executable
schema example passed; no paid API queries were run for this capture.

The record was adapted using Orchard's `from_dump`, `merge_worker` and
`apply_listing_facets`, then validated against `workerRecordSchema`.
The capture and record are in the ignored `.cache/specstream/` directory of this
checkout. They contain local executable paths and must not be copied into the
public catalog. The published worker's separate stock DuckDB 2.0.1 tests and
credential tests are recorded in its `VALIDATION.md`.

## Local checks

All 50 Orchard tests and `npm run validate` passed, including the production
build, search index and link checks. This checks the waiting inventory entry;
the SpecStream page remains unpublished. The proposed README update retains the tested
`ATTACH API_KEY` quick start and adds the standard Orchard badge and banner.

## Publication steps

1. Obtain authorization to make the worker repository and release image public.
   This exposes the source and Git history; the current release instruction did
   not settle repository visibility.
2. Confirm anonymous access to the release and
   `ghcr.io/query-farm/vgi-specstream-worker:0.1.0`.
3. Run the normal public release harvest and verification through
   `github-auto://Query-farm/vgi-specstream@v0.1.0`, and merge only this worker
   into `catalog.generated.json`. Preserve the other connector records.
4. Check the generated HTML and agent references, run the Orchard tests and site
   validation, then publish the site. The lead query requires a customer key;
   do not publish fixture results as live SpecStream output.
5. Once the page returns 200, apply `.cache/specstream/readme-orchard.patch` to
   `vgi-specstream/README.md` and push it. The patch adds the standard Orchard
   documentation badge, banner and direct connector link while preserving
   `ATTACH API_KEY` in the quick start.

Offering managed hosting additionally requires the Provisioner's catalog and
hosted-mode smoke checks. Do not add the worker to `orchard-hostable.json` by hand.
