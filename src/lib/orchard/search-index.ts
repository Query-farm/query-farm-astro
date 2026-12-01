import MiniSearch, { type Options, type AsPlainObject } from 'minisearch';

export const SEARCH_PATH = '/products/orchard/api/v1/search.json';
export const SEARCH_ASSET_PATH = '/orchard-search/index.json';
// Bump when tokenization, ranking or the cursor contract changes.
export const SEARCH_REVISION = 2;
export const LIMITS = { defaultResults: 5, maxResults: 20, queryCharacters: 200, queryTerms: 12, descriptionCharacters: 300, responseBytes: 32 * 1024 } as const;

export interface SearchDocument {
  id: string;
  kind: 'connector' | 'object';
  connector: string;
  title: string;
  description: string;
  url: string;
  objectType?: string;
  schema?: string;
  objectId?: string;
  exactNames: string[];
  exactAliases: string[];
  name: string;
  aliases: string;
  text: string;
  tasks: string;
  examples: string;
  fields: string;
  parent: string;
}

export type ConnectorSummary = Pick<SearchDocument, 'id' | 'kind' | 'connector' | 'title' | 'description' | 'url'>;
export interface SearchAsset {
  schemaVersion: 1;
  revision: number;
  indexVersion: string;
  generatedAt: string;
  connectors: ConnectorSummary[];
  index: AsPlainObject;
}

const STOP_WORDS = new Set('a an the for from with in on using how can i to and of by is are find show me my'.split(' '));
export const normalize = (text: string) => text.normalize('NFKC').toLowerCase().trim();
function searchTerm(term: string) {
  // Conservative English plurals, applied identically to queries and documents.
  if (/^[a-z]{5,}$/.test(term)) {
    if (term.endsWith('ies')) term = term.slice(0, -3) + 'y';
    else if (/(?:ches|shes|xes|zes|sses)$/.test(term)) term = term.slice(0, -2);
    else if (term.endsWith('s') && !/(?:ss|us|is)$/.test(term)) term = term.slice(0, -1);
  }
  // Small, explicit vocabulary; this endpoint does not perform semantic search.
  return term === 'unpaid' ? 'outstanding' : term;
}
export const tokenize = (text: string) => normalize(text).split(/[^\p{L}\p{N}]+/u).filter(Boolean).map(searchTerm);
export const queryTerms = (text: string) => [...new Set(tokenize(text).filter(term => !STOP_WORDS.has(term)))];
export const clip = (text: string, length: number) => {
  const chars = Array.from(text.replace(/\s+/g, ' ').trim());
  return chars.length > length ? chars.slice(0, length - 1).join('') + '…' : chars.join('');
};

export const indexOptions: Options<SearchDocument> = {
  fields: ['name', 'aliases', 'text', 'tasks', 'examples', 'fields', 'parent'],
  storeFields: ['kind', 'connector', 'title', 'description', 'url', 'objectType', 'schema', 'objectId', 'exactNames', 'exactAliases'],
  tokenize,
  processTerm: term => STOP_WORDS.has(term) ? null : term,
  searchOptions: {
    boost: { name: 8, aliases: 5, text: 3, tasks: 3, examples: 2, fields: 0.7, parent: 0.5 },
    combineWith: 'AND',
    // Short inputs must not expand to thousands of unrelated prefixes.
    prefix: term => term.length >= 3,
    fuzzy: false,
  },
};

export function createIndex(documents: SearchDocument[]) {
  const index = new MiniSearch<SearchDocument>(indexOptions);
  index.addAll(documents);
  return index;
}

export function loadIndex(value: unknown) {
  const asset = value as SearchAsset;
  if (!asset || asset.schemaVersion !== 1 || asset.revision !== SEARCH_REVISION
    || !/^[a-f0-9]{64}$/.test(asset.indexVersion) || typeof asset.generatedAt !== 'string'
    || !Array.isArray(asset.connectors) || !asset.connectors.length || !asset.index) {
    throw new Error('Invalid Orchard search index');
  }
  const connectors = new Map<string, ConnectorSummary>();
  for (const doc of asset.connectors) {
    if (doc.kind !== 'connector' || !/^[a-z0-9-]+$/.test(doc.connector)
      || typeof doc.title !== 'string' || typeof doc.description !== 'string'
      || doc.url !== `https://query.farm/products/orchard/connectors/${doc.connector}/`
      || connectors.has(doc.connector)) throw new Error('Invalid Orchard connector summary');
    connectors.set(doc.connector, doc);
  }
  const index = MiniSearch.loadJS<SearchDocument>(asset.index, indexOptions);
  if (index.documentCount < connectors.size) throw new Error('Incomplete Orchard search index');
  return { index, connectors, indexVersion: asset.indexVersion, generatedAt: asset.generatedAt };
}

export type LoadedIndex = ReturnType<typeof loadIndex>;
