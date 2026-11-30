// Per-connector Open Graph cards. src/pages/og/connectors/[slug].jpg.ts renders
// one per worker during the build (satori → resvg → sharp, all local, no
// network), so a new connector gets its card without a generation step; the
// connector page links it through connectorOgImage().
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { hostedWorker } from './hostable';
import { outcomeHeadline } from './outcome';
import type { Worker } from '../../data/vgi-workers';

export interface ConnectorCardData {
  name: string;
  /** "Query Yahoo Finance from DuckDB — live" / "Use Apache Tika in DuckDB SQL". */
  headline: string;
  icon: string;
  tint: string;
  category?: string;
  blurb: string;
  cloudflare: boolean;
  demo: boolean;
  hosted: boolean;
}

export function connectorCardData(w: Worker): ConnectorCardData {
  return {
    name: w.name,
    headline: outcomeHeadline({ slug: w.slug, name: w.name, categoryIds: w.categoryIds, secretTypes: w.facets.secretTypes, cloudflare: w.facets.cloudflare }),
    icon: w.icon,
    tint: w.primaryCategory?.tint ?? 'slate',
    category: w.primaryCategory?.name,
    blurb: w.blurb,
    cloudflare: Boolean(w.facets.cloudflare),
    demo: w.facets.demo,
    hosted: Boolean(hostedWorker(w.repo)),
  };
}

// The card's look lives in these files; hash them with the card's data so the
// `?v=` cache-buster changes whenever the rendered image would (BaseLayout does
// the same for files in public/, but this image is a build output, not one).
const TEMPLATE_FILES = ['scripts/og-images/orchard.mjs', 'scripts/og-images/render.mjs', 'public/orchard/orchard-tree-1400.png'];
let templateHash: string | undefined;

function hashTemplate(): string {
  templateHash ??= createHash('sha256')
    .update(TEMPLATE_FILES.map(f => readFileSync(join(process.cwd(), f))).reduce((a, b) => Buffer.concat([a, b]), Buffer.alloc(0)))
    .digest('hex');
  return templateHash;
}

/** The og:image path for a connector page, with a content-derived `?v=`. */
export function connectorOgImage(w: Worker): string {
  const v = createHash('sha256').update(hashTemplate()).update(JSON.stringify(connectorCardData(w))).digest('hex').slice(0, 10);
  return `/og/connectors/${w.slug}.jpg?v=${v}`;
}

// ── Category cards ─────────────────────────────────────────────────────────
// src/pages/og/categories/[category].jpg.ts renders one per category page. The
// card names a few connectors from the category, never a count (cards are
// cached by unfurlers for months).

/** Categories where neither the landing page's curated picks nor the taxonomy order lead with the best-known names. */
const CATEGORY_LEADS: Record<string, string[]> = {
  formats: ['x12', 'ical', 'bson', 'cbor'],
  analytics: ['scikit-learn', 'xgboost', 'statsmodels', 'lightgbm'],
  enterprise: ['elasticsearch', 'rabbitmq', 'pubsub', 'nats'],
};

export interface CategoryCardData {
  name: string;
  icon: string;
  tint: string;
  connectors: { name: string; icon: string }[];
}

/**
 * Up to `n` connectors to name on a category's card: CATEGORY_LEADS, else the
 * landing page's recognisable picks that belong to the category (in that order),
 * then the rest in taxonomy order (each category lists its best-known members first).
 */
export function categoryPicks(categoryId: string, members: string[], recognisable: string[], n = 4): string[] {
  const inCat = new Set(members);
  const order = [...(CATEGORY_LEADS[categoryId] ?? []), ...recognisable, ...members];
  return [...new Set(order.filter(s => inCat.has(s)))].slice(0, n);
}

type CategoryLike = { id: string; name: string; icon: string; tint: string };

/** `recognisable`: RECOGNISABLE_CONNECTORS from landing-data.ts (passed in so this module stays importable from tests). */
export function categoryCardData(c: CategoryLike, members: Worker[], recognisable: string[]): CategoryCardData {
  const bySlug = new Map(members.map(w => [w.slug, w]));
  const picks = categoryPicks(c.id, members.map(w => w.slug), recognisable);
  return {
    name: c.name,
    icon: c.icon,
    tint: c.tint,
    connectors: picks.map(s => bySlug.get(s)!).map(w => ({ name: w.name, icon: w.icon })),
  };
}

/** The og:image path for a category page, with a content-derived `?v=`. */
export function categoryOgImage(c: CategoryLike, members: Worker[], recognisable: string[]): string {
  const v = createHash('sha256').update(hashTemplate()).update(JSON.stringify(categoryCardData(c, members, recognisable))).digest('hex').slice(0, 10);
  return `/og/categories/${c.id}.jpg?v=${v}`;
}
