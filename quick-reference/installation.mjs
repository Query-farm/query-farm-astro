import { queryFarmRepositoryName, queryFarmSetupSql, queryFarmLoadSql } from '../src/data/query-farm-repository.ts';

// Printed setup follows the website, independently of historical API checks.
export function installationFor(slug) {
  const name = queryFarmRepositoryName(slug);
  return name ? {
    label: 'DuckDB 2.0.1+',
    sql: `${queryFarmSetupSql(name)}\n-- Later sessions: ${queryFarmLoadSql(name)}`,
  } : {
    label: 'Build from source',
    sql: '',
  };
}

export function installationInputs(slug) {
  const setup = installationFor(slug);
  return { 'install-label': setup.label, 'install-sql': setup.sql };
}
