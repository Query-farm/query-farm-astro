# Transit releases and Orchard registration

Four independent TypeScript workers have public `v0.2.0` releases and signed multi-architecture container images. Their actual released binaries were harvested into Orchard, and the production provisioner has all four registered for managed hosting. The site's hostability data is generated from that provisioner commit.

| Worker | Catalog | Public image |
| --- | --- | --- |
| [vgi-gtfs](https://github.com/Query-farm/vgi-gtfs/releases/tag/v0.2.0) | `gtfs` | `ghcr.io/query-farm/vgi-gtfs-worker:0.2.0` |
| [vgi-mta](https://github.com/Query-farm/vgi-mta/releases/tag/v0.2.0) | `mta` | `ghcr.io/query-farm/vgi-mta-worker:0.2.0` |
| [vgi-metro-north](https://github.com/Query-farm/vgi-metro-north/releases/tag/v0.2.0) | `metro_north` | `ghcr.io/query-farm/vgi-metro-north-worker:0.2.0` |
| [vgi-njtransit](https://github.com/Query-farm/vgi-njtransit/releases/tag/v0.2.0) | `njtransit` | `ghcr.io/query-farm/vgi-njtransit-worker:0.2.0` |

## Verification

`publication.json` records source commits, successful GitHub CI runs, release verification, downloaded archive hashes, verified SLSA provenance, anonymously pulled image digests, image signature checks, and authenticated Docker SQL results. Executables are published for Linux amd64/arm64, macOS arm64, and Windows amd64. Images cover Linux amd64/arm64.

Every worker passed `make check`, `make test-stock`, `make test-artifact`, `make test-hosted`, and `make export-catalog`. The release adds ten commuter agent questions per worker. All 96 source LLM questions passed at L3: GTFS 27, MTA 25, Metro-North 22, and NJ Transit 22. The GitHub release assets include the question validation reports. GitHub CI passed every Linux and Windows lane, including Docker SQL and the two-worker continuation test. A Windows cleanup race found during CI was fixed by waiting for test workers to exit before removing SQLite files.

Released binaries were loaded using `github-auto://`, outside their source checkouts. All four score 100/L2 with no metadata errors or warnings. GTFS's 17 executable checks, MTA's 14, and each other agency's 13 passed. Ten additional commuter assertions per worker passed against the downloaded release. Public container images also passed those commuter queries under Orchard authentication. Agent coverage uses the grader sidecar downloaded from the same public release tag; those reference answers intentionally remain outside runtime metadata.

Test engines: stock DuckDB 2.0.1 with Query Farm VGI, and Haybarn 2.0.1rc3 (engine 2.0.1). Measured protocol: 3.4.0. Resolved SDK: 0.52.1, RPC 0.30.1. Starter: `Query-farm/vgi-starter-typescript` template 1.4.1, source revision `ef552bb3d0df47616d1fea140eb6a9efbd8af594`.

The production provisioner update is commit `bec4e1b`, Cloudflare version `25a2119d-a7ce-437f-b8be-fa271630f63f`. Its type check and 221 tests passed. The four hosted defaults now select `v0.2.0`; their minimum allowed release remains `v0.1.0`. Unrelated catalog entries and existing customer deployments were preserved. Website validation runs through the normal Pages deployment gate.

MTA also exposes `mta.main.subway_status()` for active subway alerts by line, with explicit freshness and unknown-status handling. Its Orchard showcase uses the live public feed. Commuter fixtures are fictional, support station platforms, calendar exceptions and overnight service, and remain available in hosted mode.

## Query a release

These use the same bundled synthetic feeds checked by the release verification:

```sql
CREATE EXTENSION REPOSITORY IF NOT EXISTS query.farm;
INSTALL AND LOAD vgi FROM query.farm;

ATTACH 'gtfs' (TYPE vgi, LOCATION 'github-auto://Query-farm/vgi-gtfs@v0.2.0');
SELECT count(*) FROM gtfs.main.stops('sample:schedule'); -- 2
SELECT count(*) FROM gtfs.main.arrivals('sample:realtime'); -- 3

ATTACH 'mta' (TYPE vgi, LOCATION 'github-auto://Query-farm/vgi-mta@v0.2.0');
SELECT count(*) FROM mta.main.stops('subway', source := 'sample:schedule'); -- 2

ATTACH 'metro_north' (TYPE vgi, LOCATION 'github-auto://Query-farm/vgi-metro-north@v0.2.0');
SELECT count(*) FROM metro_north.main.stops('metro_north', source := 'sample:schedule'); -- 2

ATTACH 'njtransit' (TYPE vgi, LOCATION 'github-auto://Query-farm/vgi-njtransit@v0.2.0');
SELECT count(*) FROM njtransit.main.stops('rail', source := 'sample:schedule'); -- 2
```

Generic GTFS managed hosting has public schedule names `@mta-subway`, `@metro-north`, and `@lirr`; append `-realtime` for their train updates. The subway realtime name covers lines 1 through 7. An explicit `GTFS_FEEDS_JSON` replaces the complete default list when self-hosting. Agency workers use their official feed IDs. Hosted callers cannot choose arbitrary URLs or local files.

## Captured examples and limits

The website capture used the released binaries and stock DuckDB: GTFS 33 examples, Metro-North 35, MTA 37, and NJ Transit 13. NJ Transit's 22 live examples require provider credentials and were skipped. No provider credentials were supplied for NJ Transit or MTA Bus live validation.

Local snapshots have a 256 MiB aggregate payload bound and ten-minute expiry. Orchard's shared backend supports continuation across worker processes, chunks values, and bounds each snapshot at 256 MiB. Completed scans clean up immediately; abandoned shared scans are reclaimed through time buckets on later calls or the attach inactivity policy. The local two-worker test uses the SDK SQLite backend; production Cloudflare shared storage was not exercised by a customer deployment.

## Reproduce registration

`harvest-releases.py` downloads the release tag's lint policy and grader sidecar, verifies the actual public binary, measures its protocol, and merges only these four records through Orchard's normal adapters. It preserves every unrelated record.

```sh
uv run --no-project --prerelease=allow --with haybarn==2.0.1rc3 \
  --with 'vgi-lint-check>=2,<3' python scripts/vgi-workers/transit/harvest-releases.py --tag v0.2.0
```

The provisioner's `scripts/build-catalog.py --only vgi-gtfs,vgi-mta,vgi-metro-north,vgi-njtransit` checks public release images, SDK compatibility, HTTP serving, environment requirements, and the published-image smoke evidence. After verifying and deploying its catalog, use `npm run export:site-catalog` to regenerate `orchard-hostable.json`; do not hand-edit hostability.

`prepare.py` and `validate.mjs` remain available for local pre-release checks. Their ignored `*.local.json` files are staging artifacts, never the public catalog.

## Earlier release-pin refresh

During the initial v0.1.0 registration, the site's mandatory deployment gate found 73 existing entries behind their latest releases. Those releases were reverified on engine 2.0.1 / protocol 3.4 before updating their catalog records; `freshness-refresh.json` records every prior/new tag and dump hash. Other entries and the provisioner's existing hosted defaults were preserved. The refresh command now loads each published tag's lint policy and grader sidecar so it measures metadata under the worker's own declared policy. It still verifies the actual released worker and enforces the runtime protocol.
