# PDF Extractor walkthrough review

The Orchard connector page and the DuckDB article now use the same editions of two public aviation PDFs. The examples run against PDF Extractor 0.2.4 and DuckDB 2.0.1.

## SQL analyst

**Finding.** A successful query can still count the wrong thing. Table 6 and Table 6A describe different carriers. A repeated identifier can appear in an index and again in a report.

**Recommendation.** Inspect the source layout first, choose explicit boundaries, and check totals and record counts independently. The reviewer verified a Sydney contract and a California resource directory as potential record examples.

**Decision.** Use [DOT Table 6A](https://rosap.ntl.bts.gov/view/dot/84113/dot_84113_DS1.pdf#page=27) for the table and [NASA’s report set](https://asrs.arc.nasa.gov/docs/rpsts/upsets.pdf) for the records. NASA keeps the story on one beat and gives readers a check on every record in a full document. The dated entries and synopses pair up exactly. Voluntary submissions cannot establish an incident rate.

## UI specialist

**Finding.** The default showcase hides the results when an image is present. A full page at column width makes small type hard to read.

**Recommendation and implementation.** Keep SQL and HTML results beside annotated source excerpts. The DOT crop highlights the headings, PSA row and printed totals. The two NASA excerpts show the same accession number with and without a date. The boxes use measured word and field locations, and the NASA excerpts stack on narrow screens. Each image links to its page. The source links and results work without JavaScript.

## Developer experience specialist

**Finding.** The original install path opened an included sales fixture. Substituting a new file left a query that assumed the same sales columns. HTTP and launch mode cannot open a reader’s local PDFs.

**Recommendation and implementation.** Provide both PDFs and a complete SQL file in one download. Attach the named files with the local worker, inspect the catalog, then use the detected record kind or supply printed labels. Identify document-specific names in the technical reference. The [worker operating guide](https://github.com/Query-farm/vgi-pdf-extractor/blob/v0.2.4/OPERATIONS.md) describes the transport restrictions.

## Reproduction

Run `uv run --with duckdb==2.0.1 python scripts/articles/capture-pdf-records.py` with Poppler and uv installed. Run `node scripts/generate-pdf-records-og-image.mjs` for the social card. The capture script checks both source hashes before executing SQL. When replacing either PDF, review the new physical page numbers, field positions and expected results before changing those hashes.
