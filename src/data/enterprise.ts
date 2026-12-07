/** Public enterprise offer. Keep the website and downloadable briefs aligned. */
export const enterprise = {
  title: 'Make your systems work together.',
  description: 'Query Farm connects your existing warehouses, applications and services through one governed data access layer. Query data on demand and reuse connections and business logic across your analysts, applications and AI agents.',
  availability: 'Query Farm delivers scoped platform implementations with agreed software, source integrations, deployment responsibilities, and ongoing support. We establish the supported configuration and acceptance criteria for your workload during technical design.',
  evaluation: 'Crossfield currently requires a qualified development build with matching DuckDB engine changes. It is not included in existing Haybarn packages or installable in stock DuckDB.',
};

/** User-approved anonymous references; do not infer stack, scale, or outcomes. */
export const enterpriseExperience = [
  { title: 'Automotive telemetry', description: 'Systems delivered for an automotive telemetry company.' },
  { title: 'Financial services', description: 'Systems delivered for a financial firm in New York City.' },
];

export const enterpriseProducts = [
  { name: 'Orchard & VGI', role: 'Connect the systems you depend on.', description: 'Bring APIs, files, models, and your own code into queries alongside warehouse data. Use an existing connector or build the missing integration.', href: '/products/orchard/', image: '/orchard/orchard-tree-480.webp' },
  { name: 'Crossfield', role: 'Give business metrics a shared definition.', description: 'Define the records, calculations, and dimensions behind a number. Inspect and version the reporting rules your team agrees on.', href: '/products/crossfield/', image: '/crossfield/crossfield-survey-transparent-480.webp' },
  { name: 'Rowfence', role: 'Control access to data and functions.', description: 'Apply row, column, and function policies to VGI requests using the caller’s identity, with records of policy decisions.', href: '/products/rowfence/', image: '/rowfence/rowfence-garden-transparent-480.webp' },
  { name: 'Cupola', role: 'Give analysts a place to work.', description: 'Explore catalogs and query data in a browser workspace that can carry your branding and connect to your sources.', href: '/products/cupola/', image: '/cupola/cupola-pavilion-transparent-480.webp' },
  { name: 'Grainlift & SDKs', role: 'Connect warehouses to the systems that use them.', description: 'Grainlift serves installed ADBC drivers over the network. Supported clients and SDKs bring data into applications, agents, and analyst tools.', href: '/products/grainlift/', image: '/grainlift/grainlift-elevator-transparent-480.webp' },
  { name: 'Haybarn & engineering', role: 'Make the deployment maintainable.', description: 'Agree on builds, supported versions, operational ownership, and an upgrade path. Work directly with the engineers behind the tools.', href: '/products/haybarn/', image: '/products/haybarn/haybarn-farmyard-transparent-480.webp' },
];

export const enterpriseResources = [
  { id: 'overview', title: 'Platform overview', description: 'The business case, product roles, and ways to work with Query Farm.', pages: 2 },
  { id: 'presentation', title: 'Platform presentation', description: 'Eight slides to introduce the offering to your team and project sponsor.', pages: 8 },
  { id: 'technical-brief', title: 'Technical evaluation guide', description: 'Architecture, identity, semantic rules, and the evidence to review together.', pages: 3 },
  { id: 'implementation-brief', title: 'Implementation brief', description: 'Delivery scope, responsibilities, acceptance criteria, and ongoing support.', pages: 2 },
];
export const resourceHref = (id: string) => `/enterprise/downloads/query-farm-${id}.pdf`;

export const implementationPhases = [
  { title: 'Agree on the outcome.', detail: 'Choose a business workflow, its owner, the source systems, and the answers that will establish correctness. Confirm build compatibility, deployment constraints, and a fixed scope and fee.' },
  { title: 'Connect, define, and govern.', detail: 'Configure the agreed sources and identity provider. Author the semantic model, implement access policies, and connect the agreed analyst, application, and agent interfaces.' },
  { title: 'Prove it on your workload.', detail: 'Check results against agreed reference answers. Exercise allow and deny cases, measure latency and source limits, and demonstrate the operating and upgrade procedures.' },
  { title: 'Launch with clear ownership.', detail: 'Review acceptance evidence, operating procedures, and support responsibilities. Hand over the agreed artifacts and put the release and maintenance plan into operation.' },
];

export const enterpriseFaq = [
  { q: 'What does an enterprise engagement include?', a: 'Platform implementation, source integration, business definitions, access policies, and the interfaces your team needs. We agree on the included software, supported configuration, deliverables, and acceptance criteria. The proposal also defines maintenance, support, and any managed operation.' },
  { q: 'Can we keep our current warehouse and applications?', a: 'Yes. We start from your existing systems and choose how to access each source. Live access, caching, and prepared data have different performance and freshness tradeoffs. The evaluation establishes the right approach for your workload.' },
  { q: 'Do we need ETL, exports, or sync jobs?', a: 'Direct source connections let queries request data when it is needed. You can avoid waiting for scheduled exports and maintaining another synchronized copy. Actual freshness and response time depend on the source, connector, and any caching. We evaluate source load, rate limits, and failure behavior for your workload.' },
  { q: 'Does every interface use the same permissions and definitions?', a: 'That is an acceptance requirement for the interfaces included in your deployment. Rowfence enforces policy on VGI traffic. Crossfield evaluates supported semantic requests in a matching engine. A direct database connection or a separate Grainlift path needs its own verified enforcement; it does not automatically inherit those controls.' },
  { q: 'Where does the platform run?', a: 'Start on a laptop, self-host on your own infrastructure, or deploy in the cloud. Query Farm can operate selected components for you. We choose the supported configuration around your workload, source access, identity provider, data residency and operating responsibilities.' },
  { q: 'How is the offering priced?', a: 'We price the implementation and supported deployment around the business workflow and operating responsibilities, without per-seat platform pricing. Scoped implementation is quoted at a fixed fee. The proposal separately identifies platform software, connector coverage, maintenance and support, and any managed infrastructure.' },
  { q: 'How does Crossfield affect the deployment?', a: enterprise.evaluation + ' We confirm its supported query contracts and matched connector components during technical scoping.' },
];
