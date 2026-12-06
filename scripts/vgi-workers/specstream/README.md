# SpecStream Orchard registration

The connector is `Query-farm/vgi-specstream`, catalog and slug `specstream`,
release [v0.1.0](https://github.com/Query-farm/vgi-specstream/releases/tag/v0.1.0).
Its Orchard page is generated at `/products/orchard/connectors/specstream/`.
The repository, release archives and
`ghcr.io/query-farm/vgi-specstream-worker:0.1.0` are public. The container index
includes Linux amd64 and arm64.

The inventory, News/social/research category, search aliases, icon and lead query
live in the existing Orchard data files. `ATTACH_CREDENTIALS.specstream` keeps
`API_KEY` in the installation recipes. The human and agent guides explain
DuckDB secrets as an alternative, including named-secret selection. The secret
flag on attachment options is preserved in exported declarations.

## Verification

The catalog was harvested anonymously from
`github-auto://Query-farm/vgi-specstream@v0.1.0`, using Orchard's `fetch_github`,
`from_dump`, `merge_worker` and `apply_listing_facets` adapters. Existing connector
records were preserved. Only executable archives are listed as platform downloads;
Sigstore signature and provenance bundles remain available on the release page.

On 2026-12-06, the released worker advertised VGI protocol 3.4.0 through Haybarn
2.0.1rc3 (engine 2.0.1, extension 9773130dde). It exposes four table functions,
`api_key` and `secret_name` attach options, and the `specstream` secret type.
Metadata scored 100/100. The credential-free schema example passed.

Stock DuckDB 2.0.1 separately executed the rendered GitHub installation recipe
with `ATTACH API_KEY` and the Orchard lead query against a disposable API fixture.
It also attached the published OCI image, discovered all four functions and
bound the search schema. Neither check used a production API key or spent credit.
Fixture output is not published as a live SpecStream result.

## Refresh

Harvest the latest public release and verify its actual distributable artifact
on engine 2.0.1 / VGI protocol 3.4. Merge only the refreshed connector record,
keeping other records intact. Confirm anonymous image access before advertising it.
The README badge, banner and documentation link point to the connector page.

```sh
npm run test:orchard
npm run check
npm run validate
npm run test:orchard-agent-docs
npm run check:orchard-releases
```

Managed hosting is a separate registration. Only the Provisioner's generated
production catalog may mark this connector hostable; do not edit
`orchard-hostable.json` by hand.
