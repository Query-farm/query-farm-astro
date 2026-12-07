/** Integration examples, not customer or partner endorsements.
 * Warehouse drivers: https://adbc-drivers.org/drivers/ (reviewed 2026-12-06).
 * Grainlift loads downstream ADBC drivers; availability is not deployment qualification.
 * Consumer paths: /vgi/languages/, /vgi/build-with-an-agent/, /products/cupola/.
 */
export interface IntegrationMark {
  name: string;
  icon?: string;
  image?: string;
}

export const warehouseIntegrations = [
  { name: 'Snowflake', icon: 'snowflake', docs: 'https://adbc-drivers.org/drivers/snowflake/' },
  { name: 'Databricks', icon: 'databricks', docs: 'https://adbc-drivers.org/drivers/databricks/' },
  { name: 'BigQuery', icon: 'googlebigquery', docs: 'https://adbc-drivers.org/drivers/bigquery/' },
  { name: 'Amazon Redshift', icon: 'amazonredshift', docs: 'https://adbc-drivers.org/drivers/redshift/' },
  { name: 'PostgreSQL', icon: 'postgresql', docs: 'https://arrow.apache.org/adbc/current/driver/postgresql.html' },
  { name: 'DuckDB', icon: 'duckdb', docs: 'https://duckdb.org/docs/stable/clients/adbc' },
] satisfies (IntegrationMark & { docs: string })[];

export const platformInterfaces: { title: string; href: string; marks: IntegrationMark[] }[] = [
  { title: 'Applications & services', href: '/vgi/languages/', marks: [{ name: 'Python', icon: 'python' }, { name: 'TypeScript', icon: 'typescript' }] },
  { title: 'AI agents', href: '/vgi/build-with-an-agent/', marks: [{ name: 'Claude', icon: 'claude' }, { name: 'Codex', image: '/vgi/agents/codex.svg' }] },
  { title: 'Analyst tools', href: '/products/cupola/', marks: [{ name: 'Cupola', image: '/cupola/cupola-mark.svg' }, { name: 'Jupyter', icon: 'jupyter' }] },
];

export const warehouseMessage = {
  title: 'Keep your warehouse. Connect what comes next.',
  description: 'Query warehouses and business systems on demand, without export or sync jobs. Deliver the results to applications, AI agents, and analysts.',
  qualification: 'Warehouse connections use ADBC drivers. We validate the selected drivers, operations, and access controls for your deployment.',
};
