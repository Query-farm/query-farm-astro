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

