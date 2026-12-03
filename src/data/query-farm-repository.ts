// The Query.Farm extension repository, where the DuckDB 2.0 builds of our
// extensions are published and signed. DuckDB 1.4 and 1.5 still install them
// from the community repository.
export const QUERY_FARM_REPOSITORY_HOST = 'query.farm';

// Page slug -> the name DuckDB installs and loads, for every extension
// published to the repository. Most are the same; openprompt is not.
const repositoryExtensionNames: Record<string, string> = {
  a5: 'a5',
  adbc_scanner: 'adbc_scanner',
  airport: 'airport',
  bitfilters: 'bitfilters',
  cronjob: 'cronjob',
  crypto: 'crypto',
  datasketches: 'datasketches',
  evalexpr_rhai: 'evalexpr_rhai',
  fuzzycomplete: 'fuzzycomplete',
  geosilo: 'geosilo',
  hashfuncs: 'hashfuncs',
  http_client: 'http_client',
  httpserver: 'httpserver',
  inflector: 'inflector',
  json_schema: 'json_schema',
  jsonata: 'jsonata',
  lindel: 'lindel',
  marisa: 'marisa',
  minijinja: 'minijinja',
  openprompt: 'open_prompt',
  quickjs: 'quickjs',
  radio: 'radio',
  rapidfuzz: 'rapidfuzz',
  redis: 'redis',
  shellfs: 'shellfs',
  stochastic: 'stochastic',
  tera: 'tera',
  textplot: 'textplot',
  tributary: 'tributary',
  tsid: 'tsid',
  vgi: 'vgi',
  webmacro: 'webmacro',
};

// Extensions with no DuckDB 1.4/1.5 build in the community repository: their
// pages offer no "DuckDB 1.5" install. VGI's community entry is a DuckDB 2.0
// placeholder that points readers at the Query.Farm repository.
const noLegacyCommunityBuild = new Set(['vgi']);

export function hasLegacyCommunityBuild(name: string): boolean {
  return !noLegacyCommunityBuild.has(name);
}

// Extensions Haybarn ships through its own community channel rather than its
// copy of the Query.Farm repository (haybarn-extensions.query.farm).
const haybarnCommunityExtensions = new Set(['vgi']);

// Haybarn setup, without the per-session LOAD.
export function haybarnInstallSql(name: string): string {
  if (haybarnCommunityExtensions.has(name)) return `INSTALL ${name} FROM community;`;
  return [
    "SET allow_extension_repositories = 'allowed';",
    'CREATE EXTENSION REPOSITORY IF NOT EXISTS query_farm',
    "  WITH PREFIX 'https://haybarn-extensions.query.farm';",
    `INSTALL ${name} FROM query_farm;`,
  ].join('\n');
}

// Haybarn's per-session LOAD.
export function haybarnLoadSql(name: string): string {
  return haybarnCommunityExtensions.has(name) ? `LOAD ${name};` : `LOAD ${name} FROM query_farm;`;
}

export function queryFarmRepositoryName(slug: string): string | undefined {
  return repositoryExtensionNames[slug];
}

// DuckDB 2.0.1+: resolve the repository and signing keys from its HTTPS host.
export const QUERY_FARM_REPOSITORY_SETUP = `CREATE EXTENSION REPOSITORY IF NOT EXISTS ${QUERY_FARM_REPOSITORY_HOST};`;

// Complete first-session setup for copyable examples.
export function queryFarmSetupSql(name: string): string {
  return `${QUERY_FARM_REPOSITORY_SETUP}\nINSTALL AND LOAD ${name} FROM ${QUERY_FARM_REPOSITORY_HOST};`;
}

export function queryFarmLoadSql(name: string): string {
  return `LOAD ${name} FROM ${QUERY_FARM_REPOSITORY_HOST};`;
}

// Shared by extension pages and blog next-step cards. Keep v2.0 as the current
// 2.x tab ID so a reader's saved choice continues to select the default setup.
export function queryFarmInstallTabs(repositoryName: string) {
  const tabs = [
    {
      id: 'v2.0',
      label: 'DuckDB 2.0.1+',
      icon: 'simple-icons:duckdb',
      lang: 'sql',
      steps: [
        {
          title: '1. Install and load',
          description: 'Registers query.farm, pins its signing keys, and installs and loads the signed extension. Requires DuckDB 2.0.1 or later; safe to run again.',
          code: queryFarmSetupSql(repositoryName),
        },
        {
          title: '2. Load in later sessions',
          description: 'Repository registration is saved on your machine. Keep FROM query.farm when loading the extension in a new session.',
          code: queryFarmLoadSql(repositoryName),
        },
      ],
    },
    {
      id: 'v1.5',
      label: 'DuckDB 1.5',
      icon: 'simple-icons:duckdb',
      lang: 'sql',
      steps: [
        {
          title: '1. Install once',
          description: 'Downloads the extension from the DuckDB community repository. The same steps work on DuckDB 1.4.',
          code: `INSTALL ${repositoryName} FROM community;`,
        },
        {
          title: '2. Load in every session',
          description: 'Loads the installed extension. Run it at the start of each DuckDB session.',
          code: `LOAD ${repositoryName};`,
        },
      ],
    },
  ];
  return hasLegacyCommunityBuild(repositoryName) ? tabs : tabs.filter(tab => tab.id !== 'v1.5');
}
