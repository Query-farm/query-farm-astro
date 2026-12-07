export const comparisonReviewed = '2026-12-06';
export type EvidenceLink = { label: string; href: string };
export type ComparisonRow = { topic: string; queryFarm: string; alternative: string; implication: string; sources: EvidenceLink[] };
export type PlatformComparison = {
  slug: string; name: string; logo: { src: string; width: number; height: number }; title: string; description: string; heading: string; lead: string;
  distinction: string; scope: string; rows: ComparisonRow[];
  savings: { title: string; body: string; measure: string }[];
  fit: string[]; alternativeFit: string[];
};
const link = (label: string, href: string): EvidenceLink => ({ label, href });
export const comparisonSources = {
  vgi: link('VGI architecture', '/vgi/architecture/'),
  build: link('Build a VGI worker', '/vgi/building-a-worker/'),
  languages: link('VGI SDKs and transports', '/vgi/languages/'),
  pushdown: link('VGI pushdown and statistics', '/vgi/docs/python/how-to/pushdown-and-statistics/'),
  cache: link('VGI result caching', '/vgi/docs/python/how-to/result-caching/'),
  rowfence: link('Rowfence enforcement', '/vgi/row-column-security/'),
  qualification: link('Crossfield availability and limits', '/products/crossfield/docs/compatibility/'),
  starArchitecture: link('Starburst execution architecture', 'https://docs.starburst.io/latest/overview/concepts.html'),
  starConnectors: link('Starburst connector development', 'https://docs.starburst.io/latest/develop/connectors.html'),
  starPython: link('Starburst Python UDF runtime', 'https://docs.starburst.io/latest/udf/python.html'),
  starPushdown: link('Starburst pushdown', 'https://docs.starburst.io/latest/optimizer/pushdown.html'),
  starSecurity: link('Starburst row filters and column masks', 'https://docs.starburst.io/latest/security/biac-masks-filters.html'),
  starClusters: link('Galaxy cluster operation and suspension', 'https://docs.starburst.io/starburst-galaxy/cluster-administration/galaxy-cluster-basics.html'),
  starPricing: link('Starburst public pricing', 'https://www.starburst.io/pricing/'),
  starBilling: link('Galaxy billing components', 'https://docs.starburst.io/starburst-galaxy/cluster-administration/monitor-and-manage-cost-and-performance/billing-basics.html'),
  databricks: link('Databricks federation approaches', 'https://docs.databricks.com/aws/en/query-federation/'),
  databricksQuery: link('Databricks remote_query', 'https://docs.databricks.com/aws/en/query-federation/remote-queries'),
  databricksPushdown: link('Databricks federation performance', 'https://docs.databricks.com/aws/en/query-federation/performance-recommendations'),
  databricksHttp: link('Databricks HTTP connections', 'https://docs.databricks.com/aws/en/query-federation/http'),
};
const s = comparisonSources;

export const platformComparisons: PlatformComparison[] = [
  {
    slug: 'starburst', name: 'Starburst',
    logo: { src: '/enterprise/brands/starburst.svg', width: 124, height: 25 },
    title: 'Query Farm vs Starburst: Architecture, Extensibility & Cost',
    description: 'Compare Query Farm and VGI with Starburst Galaxy and Enterprise: custom workers, Python dependencies, query execution, access controls, operating cost and ROI.',
    heading: 'Query Farm and Starburst. Choose where the work runs.',
    lead: 'Connect existing data systems to applications, agents and analysts with Query Farm’s platform and engineering services. Compare the connectivity, access controls, interfaces and operating model your workflow needs with Starburst’s distributed SQL platform.',
    distinction: 'VGI extends DuckDB with independently deployed tables and functions. Starburst provides a shared, distributed SQL engine. The economic question is whether your workflow needs that additional query platform.',
    scope: 'Starburst Galaxy is managed; Starburst Enterprise is self-managed. Connector and Python UDF details below refer to Enterprise documentation, not a claim that Galaxy exposes the same extension interfaces. Query Farm combines VGI with selected platform products and delivery services.',
    rows: [
      { topic: 'Query execution', queryFarm: 'DuckDB plans the query. VGI workers supply data and computation from a local process or remote service; a separate distributed SQL cluster is not required for this pattern.', alternative: 'A Trino coordinator plans work across worker nodes. The architecture is designed for shared, distributed query execution.', implication: 'For bounded application and analyst workloads, evaluate a smaller runtime footprint. For large distributed joins and shared concurrency, evaluate the cluster’s advantages.', sources: [s.vgi, s.starArchitecture] },
      { topic: 'Custom integrations', queryFarm: 'Write a worker in Python, TypeScript, Rust, Go, Java or C#. Use the runtime’s libraries and deployment tooling, and expose a typed catalog.', alternative: 'Enterprise supports custom connectors through its Trino plugin interfaces, including metadata, splits and page sources. Non-tabular sources can be adapted too.', implication: 'Compare the effort to reuse your existing SDK or service with the effort to implement and maintain a connector in the query platform.', sources: [s.build, s.languages, s.starConnectors] },
      { topic: 'Python and external dependencies', queryFarm: 'A Python worker is a separate program. It can use installed packages, files and network clients permitted by its deployment environment.', alternative: 'The documented Enterprise Python UDF runtime is sandboxed in WASM. It does not support network/file access or arbitrary additional Python packages; the feature is listed as public preview.', implication: 'This is a concrete distinction for a proprietary Python model or API SDK. Starburst’s connector/plugin route is a separate alternative; Python UDF restrictions do not describe every way to extend Starburst.', sources: [s.build, s.starPython, s.starConnectors] },
      { topic: 'Computation inside SQL', queryFarm: 'Workers expose vectorized scalar, table, table-in-out, aggregate and buffering functions, alongside catalogs. Results and inputs cross the boundary in Arrow batches.', alternative: 'Enterprise supports SQL/Python UDFs and developer interfaces for functions and table functions. Their runtime and deployment contracts differ from a VGI worker.', implication: 'Test the actual operation: an API lookup, batched enrichment, custom aggregate or model call. A checkbox for “UDF support” hides the implementation cost.', sources: [s.vgi, s.starPython, s.starConnectors] },
      { topic: 'Source work and caching', queryFarm: 'Workers can use pushed predicates and statistics; worker-advertised caching can reuse results. The worker must implement the source behavior and freshness contract.', alternative: 'Starburst supports connector-dependent projection, predicate, aggregation and join pushdown. Paid Galaxy clusters can cache query results.', implication: 'Both can avoid unnecessary work. Compare source requests, bytes returned, cache freshness and execution plans, rather than assuming one always moves less data.', sources: [s.pushdown, s.cache, s.starPushdown, s.starClusters] },
      { topic: 'Access controls', queryFarm: 'Rowfence controls rows, columns and function execution on the configured VGI path. Identity integration and protection against alternate paths are deployment tasks.', alternative: 'Enterprise provides role-based row filtering and column masking. Galaxy has its own access-control configuration.', implication: 'Match the required identities, denial cases and audit evidence. Do not price a lightly controlled worker against a fully governed deployment.', sources: [s.rowfence, s.starSecurity, s.starClusters] },
      { topic: 'Operating model', queryFarm: 'Run and size the required client engines, workers and policy services. Choose customer operation or scoped Query Farm services; maintain their versions, monitoring and recovery.', alternative: 'Galaxy manages the query service and supports suspension/scheduling. Enterprise puts cluster operation in your environment.', implication: 'A smaller set of services can reduce work, but managed Galaxy may require less customer operation than a self-hosted Query Farm deployment. Count both sides’ responsibilities.', sources: [s.vgi, s.starClusters, s.starArchitecture] },
      { topic: 'Cost boundary', queryFarm: 'Include implementation, applicable software/support, worker and client compute, source queries, network, monitoring and operator time.', alternative: 'Galaxy bills usage and plan-dependent rates, with other applicable billing components. Self-managed Enterprise requires its own commercial quote plus infrastructure.', implication: 'Use effective contracted rates and measured utilization. Query Farm’s scoped implementation is not directly comparable to a single Starburst credit price.', sources: [s.starPricing, s.starBilling] },
    ],
    savings: [
      { title: 'Avoid an unnecessary query tier.', body: 'If the workflow fits the existing DuckDB client and a small worker service, it may not need another shared query cluster.', measure: 'Total client and server compute at the same concurrency, latency and availability—not worker hosting alone.' },
      { title: 'Reuse the code you already maintain.', body: 'Wrap an existing API client, model or internal library in its normal runtime. Keep that dependency outside the query engine process.', measure: 'Time to first accepted integration, dependency updates and incident diagnosis against the actual connector alternative.' },
      { title: 'Size each capability for its workload.', body: 'An expensive model worker and a lightweight catalog service can have separate deployments and resource budgets.', measure: 'Peak and idle resource use, deployment count and operational hours. Separate deployment does not imply automatic scaling.' },
    ],
    fit: ['Custom APIs, libraries or models are central to the workflow.', 'DuckDB clients already exist and the tested workload fits their resource envelope.', 'The team values independently deployed workers and scoped engineering ownership.'],
    alternativeFit: ['A shared distributed SQL service is a central requirement.', 'Existing Starburst connectors and operations already meet the need.', 'Measured concurrency, join size or service commitments favor the Starburst configuration.'],
  },
  {
    slug: 'databricks', name: 'Databricks',
    logo: { src: '/enterprise/brands/databricks.svg', width: 132, height: 22 },
    title: 'VGI vs Databricks Lakehouse Federation: Capabilities & Cost',
    description: 'Compare VGI workers with Databricks Lakehouse Federation: custom computation, external APIs, execution placement, pushdown, governance and incremental operating cost.',
    heading: 'Query Farm and Databricks. Connect beyond the warehouse.',
    lead: 'Bring existing warehouses and business systems to applications, agents and analysts with Query Farm’s products and engineering services. Compare that approach with Databricks Lakehouse Federation, including where the wider Databricks platform fits.',
    distinction: 'Lakehouse query federation brings external database tables into Databricks. VGI provides a worker interface for both data and computation inside DuckDB queries. These solve overlapping data-access needs with different extension and execution models.',
    scope: 'This comparison focuses on Lakehouse query federation, remote_query and adjacent HTTP connectivity—not every Databricks capability. Databricks also supports application development, custom code and external APIs through other platform features.',
    rows: [
      { topic: 'Primary interface', queryFarm: 'A VGI worker exposes catalogs and typed functions, including custom computation over Arrow batches.', alternative: 'Lakehouse query federation exposes external relational databases through Unity Catalog foreign catalogs and JDBC query pushdown.', implication: 'A supported remote table and a custom business capability are different integration tasks. Compare the scope your application actually needs.', sources: [s.vgi, s.databricks] },
      { topic: 'Execution placement', queryFarm: 'Use DuckDB in the consuming environment and a worker locally or remotely. The worker can sit near the API, library or source it serves.', alternative: 'Federated queries use Databricks compute and remote database compute. Catalog federation is a separate path that queries external object storage.', implication: 'VGI can avoid adding Databricks execution solely for this workflow. Existing Databricks capacity may instead make the incremental cost small.', sources: [s.vgi, s.databricks] },
      { topic: 'Custom business code', queryFarm: 'Implement vectorized scalar, table, table-in-out, aggregate and buffering functions in supported worker SDKs.', alternative: 'Federation itself is an external data-access mechanism. Other Databricks development features are needed for custom application logic.', implication: 'Evaluate the complete implementation effort and runtime—not just connector availability.', sources: [s.build, s.databricks, s.databricksHttp] },
      { topic: 'APIs and authentication', queryFarm: 'A worker can wrap an API and expose typed results and operations. Deployment and VGI authentication determine access to that capability.', alternative: 'Databricks also offers Unity Catalog HTTP connections, credential handling and a connection proxy for external APIs. It recommends that proxy for new code over the deprecated http_request function.', implication: 'The distinction is the typed worker/function contract and execution placement, not an absence of API or OAuth support in Databricks.', sources: [s.build, link('VGI authentication', '/vgi/authentication/'), s.databricksHttp] },
      { topic: 'Native remote SQL', queryFarm: 'A worker defines the operations it exposes. Warehouse access can also use Query Farm’s ADBC Scanner or Grainlift paths, with separate interface and policy qualification.', alternative: 'remote_query executes the source’s SQL dialect without requiring a foreign catalog; its permissions and compute requirements differ from catalog access.', implication: 'Use the existing database driver when that meets the requirement. Choose a worker for a reusable capability or behavior the driver does not supply.', sources: [link('Warehouse connection paths', '/enterprise/architecture/#warehouse-connections'), s.databricksQuery] },
      { topic: 'Pushdown and concurrency', queryFarm: 'A worker can apply pushed filters and publish source statistics. Actual source calls, batch sizes and concurrency depend on the implementation.', alternative: 'Databricks documents parallel JDBC reads and source-dependent join pushdown. Availability and restrictions vary by connector and runtime.', implication: 'Do not assume single-threaded federation or universal pushdown superiority. Inspect plans and benchmark representative source load.', sources: [s.pushdown, s.databricksPushdown] },
      { topic: 'Governance and writes', queryFarm: 'Rowfence enforces policy on VGI traffic. Mutating capabilities require explicit implementation and authorization; arbitrary workers do not imply transaction semantics.', alternative: 'The documented federation paths are read-only and governed through Unity Catalog. That does not make the whole Databricks platform read-only.', implication: 'Verify every path, including direct source access, cached results and service identities. Write behavior must be part of the agreed contract.', sources: [s.rowfence, s.databricks] },
      { topic: 'Platform adoption', queryFarm: 'Start with a scoped worker or deployment and add the Query Farm products the workflow needs. Crossfield currently requires a qualified matching development build.', alternative: 'Databricks federation extends an existing Databricks/Unity Catalog environment; remote_query has explicit workspace and compute prerequisites.', implication: 'For an established Databricks customer, compare the next workflow’s incremental cost. For a new platform decision, include setup, governance and operating work on both sides.', sources: [s.qualification, s.databricksQuery] },
    ],
    savings: [
      { title: 'Keep execution close to the consumer.', body: 'A DuckDB application can use remote capabilities without routing its entire analytical workflow through a newly introduced Databricks environment.', measure: 'Incremental engine, worker and source compute, plus network and authentication infrastructure.' },
      { title: 'Publish a reusable business capability.', body: 'Wrap a model, library or API once behind a versioned worker interface, then use it from the supported DuckDB clients.', measure: 'Duplicate application integration code retired, engineering time and the support cost of the shared service.' },
      { title: 'Pay for the workflow you need.', body: 'A focused implementation can avoid adopting a larger platform solely to serve a small set of analytical operations.', measure: 'Setup and ongoing cost against the smallest Databricks configuration that satisfies the same requirements—not the customer’s whole existing contract.' },
    ],
    fit: ['The workflow needs custom computation, APIs or libraries alongside SQL.', 'DuckDB is already embedded in the consuming application or analyst workflow.', 'A separately deployed worker fits the source network and operating requirements.'],
    alternativeFit: ['Data teams already use Databricks and Unity Catalog for this work.', 'Supported database federation meets the requirement with little additional engineering.', 'The workflow also needs Databricks capabilities beyond the comparison scope.'],
  },
];

export const benchmarkRequirements = [
  { title: 'Agree on the work.', body: 'Use the same business question, source data, identity, result schema, freshness target and accepted answer. Include a selective lookup, batched enrichment and a larger join where relevant.' },
  { title: 'Match the service.', body: 'Use the same concurrency, latency target, access controls, network region and availability requirement. Record cache state, warmup, cold start and autosuspend behavior separately.' },
  { title: 'Measure the whole path.', body: 'Record successful throughput, p50/p95 latency, timeouts, source calls, bytes moved, source compute and every client/server resource. Publish failed runs and denied-access checks too.' },
  { title: 'Measure the operating work.', body: 'Track initial delivery, connector updates, release qualification, monitoring, recovery and incident effort. Keep customer labor separate from vendor service fees.' },
  { title: 'Use the actual bill.', body: 'Record effective rates, region, discounts, reserved capacity and minimum commitments. Include applicable licensing and support. Separate incremental avoidable cost from sunk spend.' },
];
