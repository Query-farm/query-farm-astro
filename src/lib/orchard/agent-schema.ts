import { ORCHARD_RUNTIME } from './runtime';
const string = { type: 'string' };
const nullableString = { type: ['string', 'null'] };
const strings = { type: 'array', items: string };
const object = (required: string[], properties: Record<string, unknown>) => ({ type: 'object', required, properties });

/** Public version-1 contract. Preservation tests additionally compare exact source declarations. */
export const agentResourceSchema = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  $id: 'https://query.farm/products/orchard/api/v1/resource.schema.json',
  title: 'Orchard agent resources',
  oneOf: [{ $ref: '#/$defs/connector' }, { $ref: '#/$defs/object' }, { $ref: '#/$defs/objectIndex' }, { $ref: '#/$defs/directory' }],
  $defs: {
    runtime: object(['engineVersion', 'protocolVersion'], {
      engineVersion: { const: ORCHARD_RUNTIME.engineVersion }, protocolVersion: { const: ORCHARD_RUNTIME.protocolVersion },
    }),
    links: object(['html', 'markdown', 'json'], { html: string, markdown: string, json: string, connector: string, connectorMarkdown: string }),
    column: object(['name', 'type'], { name: string, type: nullableString, comment: nullableString, nullable: { type: ['boolean', 'null'] } }),
    argument: object(['name', 'type'], { name: nullableString, type: nullableString, description: nullableString,
      default: {}, named: { type: ['boolean', 'null'] } }),
    resultColumn: object([], { name: nullableString, type: nullableString, description: nullableString }),
    function: object(['name', 'kind', 'arguments', 'examples', 'result_columns'], {
      name: string, kind: string, comment: nullableString, return_type: nullableString,
      tags: { type: ['object', 'null'] }, arguments: { type: 'array', items: { $ref: '#/$defs/argument' } },
      examples: strings, result_columns: { type: 'array', items: { $ref: '#/$defs/resultColumn' } },
    }),
    declaration: { oneOf: [
      object(['table'], { table: object(['name', 'kind', 'columns', 'constraints'], { name: string, kind: { enum: ['table', 'view'] },
        comment: nullableString, tags: { type: ['object', 'null'] }, columns: { type: 'array', items: { $ref: '#/$defs/column' } }, constraints: strings }) }),
      object(['overloads'], { overloads: { type: 'array', minItems: 1, items: { $ref: '#/$defs/function' } } }),
      object(['setting'], { setting: object(['name'], { name: string, type: nullableString, description: nullableString, value: {} }) }),
      object(['copyFormat'], { copyFormat: object(['name', 'format', 'options', 'examples'], { name: string, format: string,
        reads: { type: 'boolean' }, writes: { type: 'boolean' }, options: { type: 'array', items: object(['name', 'type', 'description'], { name: string, type: string, description: string }) }, examples: { type: 'array' } }) }),
    ] },
    object: object(['schemaVersion', 'resourceType', 'connector', 'catalog', 'generatedAt', 'runtime', 'release', 'object', 'links', 'interpretation'], {
      schemaVersion: { const: 1 }, resourceType: { const: 'object' }, connector: string, catalog: string, generatedAt: string,
      runtime: { $ref: '#/$defs/runtime' }, release: { type: ['object', 'null'] }, interpretation: string,
      object: object(['id', 'name', 'schema', 'kind', 'description', 'qualifiedName', 'declaration'], {
        id: string, name: string, schema: string, kind: string, description: string, qualifiedName: string, declaration: { $ref: '#/$defs/declaration' },
      }), links: { $ref: '#/$defs/links' },
    }),
    connector: object(['schemaVersion', 'resourceType', 'slug', 'name', 'catalog', 'generatedAt', 'runtime', 'release', 'links', 'authentication', 'deployment', 'setup', 'example', 'objects', 'provenance'], {
      schemaVersion: { const: 1 }, resourceType: { const: 'connector' }, slug: string, name: string, catalog: string, description: string,
      generatedAt: string, runtime: { $ref: '#/$defs/runtime' }, release: { type: ['object', 'null'] }, links: { $ref: '#/$defs/links' },
      authentication: object(['mode', 'guidance', 'interpretation', 'secrets'], { mode: { enum: ['required', 'optional', 'none_declared'] },
        guidance: string, interpretation: string, secrets: { type: 'array' } }),
      deployment: object(['local', 'selfHost', 'queryFarm', 'publicDemo'], { local: { type: 'object' }, selfHost: { type: 'object' },
        queryFarm: object(['available', 'console'], { available: { type: 'boolean' }, console: nullableString }), publicDemo: { type: ['object', 'null'] } }),
      setup: object(['extensions', 'attachSql', 'attachOptions'], { extensions: object(['duckdb', 'haybarn'], { duckdb: string, haybarn: string }), attachSql: string, attachOptions: { type: 'array' } }),
      example: { anyOf: [{ type: 'null' }, object(['title', 'sql', 'requiresCredentials', 'objects', 'evidence'], {
        title: string, sql: string, requiresCredentials: { type: ['boolean', 'null'] },
        objects: { type: 'array', items: object(['name', 'kind', 'links'], { name: string, kind: string, links: { $ref: '#/$defs/links' } }) },
        evidence: { oneOf: [
          object(['status', 'capturedAt', 'engineVersion', 'protocolVersion', 'sample'], { status: { const: 'captured_result' }, capturedAt: string,
            engineVersion: { const: ORCHARD_RUNTIME.engineVersion }, protocolVersion: { enum: ['3.4', '3.4.0'] }, sample: { type: 'object' } }),
          object(['status', 'note'], { status: { const: 'not_captured' }, note: string }),
          object(['status', 'note'], { status: { const: 'artifact_available' }, note: string }),
        ] },
      })] },
      objects: object(['total', 'index', 'search'], { total: { type: 'integer', minimum: 0 }, index: string, search: string }),
      provenance: object(['generatedAt', 'repository', 'catalogVerification', 'interpretation'], { generatedAt: string, repository: string, catalogVerification: { type: ['object', 'null'] }, interpretation: string }),
    }),
    objectIndex: object(['schemaVersion', 'resourceType', 'connector', 'generatedAt', 'page', 'pageSize', 'total', 'next', 'objects'], {
      schemaVersion: { const: 1 }, resourceType: { const: 'object_index' }, connector: string, generatedAt: string,
      page: { type: 'integer', minimum: 1 }, pageSize: { const: 25 }, total: { type: 'integer', minimum: 0 }, next: nullableString,
      objects: { type: 'array', maxItems: 25, items: object(['id', 'name', 'schema', 'kind', 'links'], { id: string, name: string, schema: string, kind: string, links: { $ref: '#/$defs/links' } }) },
    }),
    directory: object(['schemaVersion', 'resourceType', 'generatedAt', 'runtime', 'search', 'connectors'], {
      schemaVersion: { const: 1 }, resourceType: { const: 'connector_index' }, generatedAt: string, runtime: { $ref: '#/$defs/runtime' }, search: string,
      connectors: { type: 'array', items: object(['slug', 'name', 'description', 'json'], { slug: string, name: string, description: string, json: string }) },
    }),
  },
};
