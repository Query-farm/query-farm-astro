/** Some worker metadata serializes a multi-statement example as a JSON string array. */
export function exampleSql(value: string): string {
  if (!value.trimStart().startsWith('[')) return value;
  try {
    const statements: unknown = JSON.parse(value);
    if (Array.isArray(statements) && statements.length && statements.every(s => typeof s === 'string')) {
      return statements.map(s => s.trim().replace(/;?\s*$/, ';')).join('\n');
    }
  } catch { /* Ordinary SQL is left untouched. */ }
  return value;
}

/** Mask literals and comments before identifying validation-only SQL. */
function codeOnly(sql: string): string {
  return sql.replace(/--[^\n]*|\/\*[\s\S]*?\*\/|\$([a-z_]\w*)?\$[\s\S]*?\$\1\$|'(?:''|\\.|[^'])*'/gi, ' ');
}

/** These are valid tests, but should never be promoted automatically as a showcase. */
export function isProbeExample(sql: string): boolean {
  const code = codeOnly(exampleSql(sql));
  return /\blimit\s+0\b|\bwhere\s+(?:false|1\s*=\s*0)\b|^\s*(?:describe|explain)\b|\bfixture\w*\b|\b(?:rate_limit|auth_info)\b/i.test(code)
    || /\b(?:duckdb_\w+|information_schema|vgi_secret_types|vgi_catalogs)\b/i.test(code)
    || /^\s*select\s+(?:count\([^)]*\)|len\(|octet_length\()/i.test(code)
    || /\bcount\([^)]*\)\s*(?:filter\s*\([^)]*\)\s*)?[><=]/i.test(code);
}

export interface ShowcaseQuery {
  title: string;
  sql: string;
  /** This query needs the visitor's own upstream-service credentials. */
  requiresCredentials?: boolean;
  /** Input choices, sample files, or service-specific setup the visitor needs. */
  note?: string;
  /** A real artifact captured by the query (for example a PNG chart). */
  image?: { src: string; alt: string; width: number; height: number; caption: string };
}

/** Editorial selection is independent of whether result capture succeeded. */
export function chooseLeadExample<T extends { title: string | null; sql: string }>(
  curated: ShowcaseQuery | undefined,
  captured: () => T | undefined,
): ShowcaseQuery | T | undefined {
  return curated ? { ...curated, sql: exampleSql(curated.sql) } : captured();
}
