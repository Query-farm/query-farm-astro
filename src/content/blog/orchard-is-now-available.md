---
title: "Query Farm's Orchard is now available"
description: "Query APIs, public data, files, and models alongside your own tables in DuckDB. Explore more than 200 open-source connectors."
pubDate: 2026-12-03
author: "Query Farm Team"
tags: ["Orchard", "VGI", "DuckDB", "Connectors"]
draft: false
showDescription: true
showLeadVisual: true
heroImage: "/og/orchard.jpg"
heroImageAlt: "Orchard: query services, file formats, and models in SQL. An illustrated fruit tree beside a farm building."
thumbnail: "/orchard/orchard-tree-800.webp"
leadVisual:
  src: "/orchard/orchard-tree-1400.webp"
  alt: "An illustrated orchard: wires connect a fruit tree's branches to crates of data on a conveyor leading to a farmhouse workshop."
  width: 1400
  height: 1165
  mobile:
    src: "/orchard/orchard-tree-800.webp"
    width: 800
    height: 666
nextStep:
  title: "Find your next connector"
  pitch: "Search Orchard for the service, dataset, or capability you need, inspect its SQL interface, and choose where to run it."
  href: "/products/orchard/"
  cta: "Explore Orchard"
---

[Query Farm's Orchard](/products/orchard/) is now available, with **more than 200 open-source connectors for DuckDB**. Query APIs and public datasets, extract text from documents, or call machine learning functions from SQL, then use the results alongside your own tables, CSV files, and Parquet data.

Your customer list might be in a local file while invoices live in Stripe. Your project inventory might be a table while release information lives on GitHub. Orchard gives those systems tables and functions you can use in the same query.

Browse the [connector directory](/products/orchard/connectors/) to inspect each connector's SQL interface and setup instructions, or [try the Earthquakes connector in your browser](/products/orchard/connectors/earthquakes/#try-it) without installing anything.

## What you can query

Each connector is a [VGI worker](/vgi/): a program that connects a service or library to DuckDB through <a class="article-project-link" href="https://arrow.apache.org/"><img src="/vgi/icons/apache-arrow-chevrons.svg" alt="" width="20" height="20" />Apache Arrow</a>. Attach it as a catalog and query its tables and functions. The worker handles the integration; DuckDB handles the query.

A few places to start:

- **Business applications:** [Stripe](/products/orchard/connectors/stripe/) and [GitHub](/products/orchard/connectors/github/).
- **Public data:** [Open-Meteo weather](/products/orchard/connectors/open-meteo/) and [USGS earthquakes](/products/orchard/connectors/earthquakes/).
- **Infrastructure and operations:** [Kubernetes](/products/orchard/connectors/kubernetes/) and [Datadog](/products/orchard/connectors/datadog/).
- **Documents and models:** [Apache Tika](/products/orchard/connectors/tika/) for document extraction and [scikit-learn](/products/orchard/connectors/scikit-learn/) for machine learning.

Each page explains its connector's setup and credential requirements. For services such as Stripe, you supply credentials for the account you want to query.

## Try a query

[Try the Earthquakes connector in your browser](/products/orchard/connectors/earthquakes/#try-it). The demo queries public USGS data, with no installation or service credentials required.

To use the same public endpoint from DuckDB 2.0.1 or later, register the Query.Farm extension repository by its host, install VGI, and attach the connector:

```sql
CREATE EXTENSION REPOSITORY IF NOT EXISTS query.farm;
INSTALL AND LOAD vgi FROM query.farm;

ATTACH 'earthquakes' AS earthquakes (
    TYPE vgi,
    LOCATION 'https://earthquakes.vgi.query.farm'
);

SELECT time, round(mag, 1) AS mag, place
FROM earthquakes.main.recent
WHERE mag >= 4.5
ORDER BY time DESC
LIMIT 8;
```

This returns the eight most recent earthquakes of magnitude 4.5 or greater from the connector's recent-event feed. Results change as the feed updates. You can filter, aggregate, or join these rows with your own data using ordinary SQL.

Repository registration is saved on your machine. In later sessions, use `LOAD vgi FROM query.farm;` before attaching the connector. DuckDB's [repository documentation](https://duckdb.org/docs/2.0/extensions/extension_repositories#adding-a-repository-by-its-host) explains discovery and signing keys.

## Choose where it runs

**On your machine.** Follow the connector's installation instructions and run it alongside DuckDB. No Orchard account is needed; any upstream service requirements still apply.

**On your infrastructure.** Self-host a connector when you want to manage the service and its access yourself. The [VGI connection guide](/vgi/connect-to-a-worker/) explains how DuckDB connects to workers running locally or remotely.

**Hosted by Query.Farm.** We run supported connectors for your organization, with individual sign-in, deployment controls, monitoring, and logs. Each connector's page shows whether hosting is available. See [hosting and pricing](/products/orchard/hosted/) for configurations and costs.

## Useful to your coding agent, too

Orchard also provides [an agent guide](/products/orchard/agents/index.md), Markdown documentation, and JSON references. An agent can discover a connector, read its setup instructions, and inspect the exact tables and functions it needs before writing SQL.

If the integration you need is missing, you can [build a VGI worker with a coding agent](/vgi/build-with-an-agent/).
