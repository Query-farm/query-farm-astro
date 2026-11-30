// Head metadata for Orchard connector pages: <title>, meta/OG description and
// og:image alt. Kept apart from the page template so the length rules live in
// one place and can be unit-tested against the whole catalog.
//
// Title scheme: "<Name> — <subtitle>" (BaseLayout appends " | Query.Farm" to
// <title>; og:title uses it bare). When the subtitle only repeats the name
// ("Yahoo Finance — Yahoo Finance"), the head becomes "<Name> connector for
// DuckDB" instead. Either way the head is cut to TITLE_HEAD_MAX at a word
// boundary so the full <title> stays inside what search results show.
//
// No counts anywhere: these strings are cached by crawlers and unfurlers for
// months, so a connector count baked in goes stale the day the catalog grows.

/** Longest head before BaseLayout's " | Query.Farm" (13 chars): 52 + 13 = 65. */
export const TITLE_HEAD_MAX = 52;
export const DESCRIPTION_MIN = 110;
export const DESCRIPTION_MAX = 160;

interface ConnectorLike {
  name: string;
  displayTitle: string;
  blurb: string;
  subtitle?: string | null;
  primaryCategory?: { name: string } | undefined;
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

/** Cut at a word boundary to at most `max` chars, dropping dangling joiners. */
export function clipWords(text: string, max: number): string {
  if (text.length <= max) return text;
  let s = text.slice(0, max + 1);
  const sp = s.lastIndexOf(' ');
  s = sp > 0 ? s.slice(0, sp) : s.slice(0, max);
  // Drop trailing punctuation and words that read as unfinished on their own.
  for (;;) {
    const before = s;
    s = s.replace(/[\s,;:—–&/(+-]+$/, '').replace(/\s+(?:and|or|for|of|the|a|an|to|in|with|from|by|via|on)$/i, '');
    if (s === before) break;
  }
  // Never leave a parenthesis open: cut back to before it.
  if ((s.match(/\(/g) ?? []).length > (s.match(/\)/g) ?? []).length) {
    return clipWords(s.slice(0, s.lastIndexOf('(')).trimEnd(), max);
  }
  return s;
}

// Packaging words in worker titles that say nothing about the data:
// "VGI Grafana Worker", "Airbyte Connectors", "Notion Workspace as SQL".
const stripPackaging = (s: string) =>
  s.replace(/^VGI\s+/i, '').replace(/\s+(?:VGI\s+)?(?:worker|connectors?)$/i, '').replace(/\s+as SQL$/i, '').trim();

export function connectorTitle(w: ConnectorLike): string {
  const name = w.name.trim();
  const sub = stripPackaging((w.displayTitle ?? '').trim());
  const a = norm(name), b = norm(sub);
  const redundant = !b || a === b || a.includes(b) || b.includes(a);
  if (redundant) {
    const base = b.length > a.length ? sub : name;
    const withSuffix = `${base} connector for DuckDB`;
    return withSuffix.length <= TITLE_HEAD_MAX ? withSuffix : clipWords(base, TITLE_HEAD_MAX);
  }
  const head = `${name} — ${sub}`;
  if (head.length <= TITLE_HEAD_MAX) return head;
  const room = TITLE_HEAD_MAX - name.length - 3;
  const clipped = room >= 12 ? clipWords(sub, room) : '';
  if (clipped.length >= 12) return `${name} — ${clipped}`;
  const fallback = `${name} connector for DuckDB`;
  return fallback.length <= TITLE_HEAD_MAX ? fallback : clipWords(name, TITLE_HEAD_MAX);
}

const sentence = (s: string) => {
  const t = s.trim().replace(/\s+/g, ' ');
  return /[.!?]$/.test(t) ? t : `${t}.`;
};

// Tried in order; the first one that keeps the description within the max wins.
const CLAUSES = [
  'An Orchard connector: query it from DuckDB or Haybarn with one ATTACH.',
  'Query it from DuckDB or Haybarn with one ATTACH.',
];

export function connectorDescription(w: ConnectorLike): string {
  // The card blurb is curated and short; the worker's own subtitle is often a
  // fuller sentence. Take the longer of the two when it fits.
  const candidates = [w.blurb, w.subtitle ?? '']
    .map(s => s.trim())
    .filter(Boolean)
    .map(sentence)
    .filter(s => s.length <= DESCRIPTION_MAX);
  const base = candidates.sort((x, y) => y.length - x.length)[0] ?? sentence(clipWords(w.blurb, DESCRIPTION_MAX - 1));
  if (base.length >= DESCRIPTION_MIN) return base;
  for (const clause of CLAUSES) {
    const out = `${base} ${clause}`;
    if (out.length <= DESCRIPTION_MAX) return out;
  }
  return base;
}

/** `headline`: the card's outcome line (outcomeHeadline in ./outcome), read out after the category. */
export function connectorOgImageAlt(w: ConnectorLike, headline?: string): string {
  const cat = w.primaryCategory?.name;
  const lead = `${w.name} connector card for Orchard${cat ? `: ${cat}` : ''}`;
  const blurb = w.blurb.trim().replace(/\.$/, '');
  return headline ? `${lead}. ${headline}. ${blurb}` : `${lead} — ${blurb}`;
}

/** Meta description for a category page: lead phrase + the category's own text, within the max. */
export function categoryDescription(c: { name: string; description: string }): string {
  // The name keeps its own casing ("AI & language", "Microsoft Azure").
  const lead = `${c.name} connectors for DuckDB: `;
  const desc = sentence(c.description);
  const firstSentence = desc.match(/^.*?[.!?](?=\s|$)/)?.[0] ?? desc;
  for (const body of [desc, firstSentence]) {
    const withClause = `${lead}${body} Attach any of them from DuckDB or Haybarn with one line.`;
    if (withClause.length <= DESCRIPTION_MAX) return withClause;
    if (`${lead}${body}`.length <= DESCRIPTION_MAX) return `${lead}${body}`;
  }
  return `${clipWords(`${lead}${firstSentence}`, DESCRIPTION_MAX - 1)}…`;
}
