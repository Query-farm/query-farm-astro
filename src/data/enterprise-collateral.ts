import { enterprise, enterpriseProducts, enterpriseExperience, implementationPhases } from './enterprise';
import { warehouseMessage } from './enterprise-integrations';

export interface CollateralSection { heading: string; body?: string; bullets?: string[] }
export interface CollateralPage {
  title: string;
  lead?: string;
  sections?: CollateralSection[];
  image?: string;
  connections?: boolean;
  note?: string;
  dark?: boolean;
}
export interface CollateralDocument {
  id: string; title: string; format: 'document' | 'slides'; pages: CollateralPage[];
}
const productSections = enterpriseProducts.map(p => ({ heading: p.name, body: p.role + ' ' + p.description }));
const nextStep = { heading: 'Start with your workflow', body: 'Bring the systems involved, who needs access, and the decision your team needs to make. Arrange a conversation at query.farm/enterprise/implementation/ or email hello@query.farm.' };

export const enterpriseCollateral: CollateralDocument[] = [
  { id: 'overview', title: 'Enterprise platform overview', format: 'document', pages: [
    { title: enterprise.title, lead: enterprise.description, connections: true, sections: [
      { heading: 'Less integration work. More useful data.', body: 'Reuse source connections, SQL calculations and access rules across workflows. Analysts explore, applications deliver results, and agents request calculations through MCP. SQL executes the joins and arithmetic using business rules your team can inspect and test.' },
      { heading: 'Data in, out and through your organization', body: 'Query sources on demand without required ETL or scheduled exports. Send results and supported actions to the systems that use them. Start on a laptop, self-host on your infrastructure, or deploy in the cloud. We verify the operations and permissions on each agreed route.' },
      { heading: 'Experience delivering enterprise systems', body: 'Query Farm has delivered systems for an automotive telemetry company and a financial firm in New York City. Client names are confidential under nondisclosure agreements.' },
    ] },
    { title: 'The pieces, working together.', sections: [...productSections,
      { heading: 'Scoped around business value', body: 'Platform pricing has no per-seat charge. Your proposal covers implementation, software, connectors, maintenance and support, and optional managed operation. Agree on the workflow, integration work it can replace, ongoing costs and acceptance criteria.' }, nextStep], note: 'Product-specific build and deployment requirements are documented in the technical evaluation guide.' },
  ] },
  { id: 'presentation', title: 'Enterprise platform presentation', format: 'slides', pages: [
    { title: enterprise.title, lead: 'One governed data access layer for the systems your business already runs. Built on DuckDB, with SQL, MCP and client language interfaces.', image: '/media/fieldwork/products-field-960.webp', dark: true, note: 'Query Farm · Enterprise platform, implementation, and support' },
    { title: 'Engineers who deliver systems.', lead: 'Work with the team behind Query Farm’s connectors, extensions, and data tools.', sections: [
      ...enterpriseExperience.map(item => ({ heading: item.title, body: item.description })),
      { heading: 'Software you can inspect', body: 'Released Orchard connectors, published DuckDB extensions, and contributions to DuckDB and Apache Arrow.' },
    ], note: 'Client names are confidential under nondisclosure agreements.' },
    { title: 'Connect. Define. Govern. Use.', sections: productSections, note: 'Selected components and interfaces are qualified together for the agreed workload.' },
    { title: warehouseMessage.title, lead: warehouseMessage.description, connections: true, note: warehouseMessage.qualification },
    { title: 'Reuse the work across your organization.', sections: [
      { heading: 'Connections and actions', body: 'Query sources on demand. Send results and supported actions into the applications and workflows that need them.' },
      { heading: 'Calculations in SQL', body: 'An agent can request a calculation through MCP. SQL executes the joins and arithmetic. Your team can inspect definitions and test the result.' },
      { heading: 'Controlled access', body: 'Use your identity provider. Define what people, applications and agents may do, and verify permissions on every included route.' },
    ], note: 'Rowfence governs VGI traffic. Other routes need their own verified enforcement.' },
    { title: 'From your requirements to delivery.', lead: 'Agree on the sources, business definitions, access roles, interfaces, and operational responsibilities your team needs.', sections: [
      { heading: 'Scope together', body: 'Agree on feasibility, builds, interfaces, reference answers, fee, and responsibilities.' },
      { heading: 'Build and verify', body: 'Connect sources, author definitions, configure access, and exercise the agreed paths.' },
      { heading: 'Launch and support', body: 'Review acceptance evidence, hand over the operating procedures, and put the maintenance plan into operation.' },
    ], note: 'A focused technical evaluation can resolve uncertain requirements before a larger implementation.' },
    { title: 'Invest in the work your team can deliver.', sections: [
      { heading: 'Implementation', body: 'A fixed scope and fee for the agreed integration, configuration, and deliverables.' },
      { heading: 'Platform and support', body: 'A production proposal covering software, connector coverage, maintenance, and support commitments.' },
      { heading: 'Optional managed operation', body: 'Hosting and operating responsibilities defined for the selected components.' },
    ], note: 'No per-seat platform charge. Run locally, self-host on your infrastructure, or deploy in the cloud. Agree on the workload, supported configuration and ongoing costs.' },
    { title: 'What should your team be able to do?', lead: 'Bring one valuable workflow. We’ll work through the sources, definitions, access requirements, and a useful first scope.', sections: [nextStep], dark: true, note: 'query.farm/enterprise/ · hello@query.farm' },
  ] },
  { id: 'technical-brief', title: 'Technical evaluation guide', format: 'document', pages: [
    { title: 'One data access layer. Built on DuckDB.', lead: 'Connect existing sources and destinations, reuse SQL business logic, and verify access across the interfaces your organization needs.', sections: [
      { heading: 'Warehouse and system connectivity', body: 'Use installed ADBC drivers for warehouse access through ADBC Scanner or Grainlift. Drivers are available for Snowflake, Databricks, BigQuery, Redshift, PostgreSQL, and DuckDB. Orchard and VGI add APIs, files and services. Qualify reads, writes, actions, source limits and pushdown separately for each route.' },
      { heading: 'SQL and business definitions', body: 'DuckDB executes joins and calculations in SQL. Crossfield adds semantic evaluation inside a matching native engine. Agree on definitions, source bindings, reference answers and version policy. Agents can request SQL calculations through MCP; test the calculation independently of the agent’s explanation.' },
      { heading: 'Authorization', body: 'Rowfence enforces row, column, and function policies on VGI requests. Establish verified caller identity, entitlements, policy administration, and records of decisions.' },
      { heading: 'Consumer interfaces', body: 'Use SQL, MCP tools and DuckDB client languages. A configured MCP server exposes VGI workers; its SQL query tool uses an in-memory Haybarn engine. Grainlift also offers a separate ADBC path. Confirm build compatibility, supported operations and permissions on every route.' },
    ], note: 'This is a capability description. The evaluation must document actual request paths and trust boundaries.' },
    { title: 'Turn requirements into evidence.', sections: [
      { heading: 'Correct answers', bullets: ['Business owner approves definitions and source snapshots.', 'Compare every agreed metric with independently specified reference results.', 'Test grain, joins, null handling, time boundaries, and changes between model versions.'] },
      { heading: 'Controlled access', bullets: ['Exercise allowed and denied rows, columns, and functions for each role.', 'Test token expiry and the agreed revocation behavior.', 'Verify service and delegated-agent identities separately.', 'Review source credentials, alternate routes, and access to policy configuration.'] },
      { heading: 'Usable operation', bullets: ['Measure latency and concurrency on the agreed workload; document API rate limits and freshness.', 'Exercise source failures, monitoring, upgrade checks, rollback, and recovery procedures.', 'Record who operates every component and the incident response actually included.'] },
    ], note: 'OAuth establishes identity. It does not automatically establish authorization across every source, interface, or exported result.' },
    { title: 'Agree on readiness and ownership.', sections: [
      { heading: 'Build qualification', body: enterprise.evaluation + ' The evaluation also pins connector, SDK, proxy, and client versions. Grainlift framework availability varies. Check Haybarn’s published release status for the selected environment.' },
      { heading: 'Deployment and data handling', body: 'Run on a laptop, self-host on your infrastructure, or deploy in the cloud. Name where query execution, credentials, results, logs and models reside. Agree on source reachability, network controls, retention and responsibility for each component, including optional Query Farm operation.' },
      { heading: 'Procurement evidence', body: 'Review applicable software licenses, contractual ownership, support coverage, deployment-specific security evidence, and any required contractual assurances. Confirm requirements before making commitments about availability or compliance.' },
      { heading: 'Documentation to review', bullets: ['query.farm/vgi/authentication/', 'query.farm/vgi/row-column-security/', 'query.farm/products/crossfield/docs/compatibility/', 'query.farm/products/haybarn/status/', 'query.farm/products/grainlift/#framework-availability'] }, nextStep,
    ] },
  ] },
  { id: 'implementation-brief', title: 'Enterprise implementation and support', format: 'document', pages: [
    { title: 'Your platform. Our engineering.', lead: 'Reduce the integration work between systems so your team can deliver the workflows your business needs.', sections: [
      { heading: 'Start from your existing systems', body: 'Connect sources and destinations through a shared data access layer. Agree on SQL calculations, access roles and deployment constraints. Verify the supported operations and permissions for your analyst, application and agent interfaces.' },
      { heading: 'What your team brings', body: 'A business sponsor, a technical owner, authorized source access, an agreed deployment environment, reference answers, and time for weekly working sessions.' },
      { heading: 'What Query Farm brings', body: 'Engineering across Orchard, VGI, Crossfield, Rowfence, Cupola, and the selected client or service interfaces. Deliver the agreed integration, configuration and model artifacts, test evidence, documentation, and handover.' },
      { heading: 'Schedule and commercial scope', body: 'Agree on the business outcome, fixed implementation fee, schedule, deliverables and acceptance criteria. The proposal separately defines ongoing software, maintenance, support and managed operation, with no per-seat platform charge. A technical evaluation can resolve open feasibility questions.' },
    ], note: 'Query Farm has delivered systems for an automotive telemetry company and a New York City financial firm. Client names remain confidential.' },
    { title: 'A clear path to a supported deployment.', sections: [
      ...implementationPhases.map(p => ({ heading: p.title, body: p.detail })),
      { heading: 'Acceptance criteria to agree', bullets: ['Selected sources and interfaces work in the agreed environment.', 'Metrics match approved reference answers for the agreed snapshots and filters.', 'Every selected access path passes its allow and deny scenarios.', 'Observed latency, freshness, and concurrency meet the agreed targets.', 'The team receives the agreed artifacts, evidence, runbook, and support plan.'] }, nextStep,
    ], note: 'Product-specific build requirements, supported operations, and deployment responsibilities are covered in the technical evaluation guide.' },
  ] },
];
