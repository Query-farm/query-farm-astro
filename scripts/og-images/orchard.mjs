// Orchard Open Graph cards: the section card (public/og/orchard.jpg, written by
// scripts/generate-orchard-og-image.mjs), one card per connector and one per
// category, rendered at build time by src/pages/og/connectors/[slug].jpg.ts and
// src/pages/og/categories/[category].jpg.ts. All share the look of the
// hand-made cards in public/og/*.jpg: paper ground, the Query.Farm wordmark
// top-left, an eyebrow chip, a Petrona headline and the five-band strip along
// the bottom edge. Everything here is local files — no network at build time.
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import sharp from 'sharp';
import { wordmark, clip, COLORS, WIDTH, HEIGHT } from './render.mjs';

const fromHere = (rel, repoRel) => {
  const local = fileURLToPath(new URL(rel, import.meta.url));
  return existsSync(local) ? local : join(process.cwd(), repoRel);
};

const TREE_PNG = fromHere('../../public/orchard/orchard-tree-1400.png', 'public/orchard/orchard-tree-1400.png');
const TREE_ASPECT = 1165 / 1400;
const PH_ICONS = JSON.parse(readFileSync(fromHere('../../node_modules/@iconify-json/ph/icons.json', 'node_modules/@iconify-json/ph/icons.json'), 'utf-8'));

/** The bottom strip on every card: the five Strata Sun bands, sampled from public/og/haybarn.jpg. */
const STRIP = ['#d9a441', '#45632f', '#567f9b', '#7a5230', '#d57753'];

/** Category tints — the `--color-cat-*` tokens in src/styles/global.css (tile ground + ink). */
export const TINTS = {
  gold: { tile: '#f3e4c4', ink: '#6d4718' },
  field: { tile: '#dee8d1', ink: '#3b5626' },
  clay: { tile: '#f2ded4', ink: '#7d4028' },
  slate: { tile: '#d8e3e8', ink: '#2f5058' },
  plum: { tile: '#e7dbe6', ink: '#59385a' },
  moss: { tile: '#e3e6d2', ink: '#4a5526' },
};

const FIELD_700 = '#45632f';
const SOIL_100 = '#efe9db';

/** Minimal satori element helper. */
const el = (style, children) => ({ type: 'div', props: { style: { display: 'flex', ...style }, children } });
const img = (src, width, height, style = {}) => ({ type: 'img', props: { src, width, height, style } });

/** A Phosphor glyph (`ph:name` or bare name) as a single-colour SVG data URI. */
export function phIcon(name, color) {
  const key = name.replace(/^ph:/, '');
  const icon = PH_ICONS.icons[key] ?? PH_ICONS.icons.cube;
  const size = icon.width ?? PH_ICONS.width ?? 256;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${icon.height ?? PH_ICONS.height ?? size}" fill="${color}" color="${color}">${icon.body.replaceAll('currentColor', color)}</svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
}

const treeCache = new Map();
/** The Orchard illustration, downscaled once per size (keeps the satori SVG small). */
async function tree(width) {
  if (!treeCache.has(width)) {
    const buf = await sharp(TREE_PNG).resize({ width: width * 2 }).png({ palette: true }).toBuffer();
    treeCache.set(width, `data:image/png;base64,${buf.toString('base64')}`);
  }
  return treeCache.get(width);
}

function strip() {
  return el(
    { position: 'absolute', left: 0, bottom: 0, width: `${WIDTH}px`, height: '8px' },
    STRIP.map(c => el({ flex: 1, height: '8px', backgroundColor: c }, [])),
  );
}

/** The eyebrow chip: a white rounded tile holding a glyph, then a sun-700 label. */
function eyebrow({ icon, iconColor = FIELD_700, label, labelColor = COLORS.sun700 }) {
  return el({ alignItems: 'center', gap: '14px' }, [
    el(
      { width: '48px', height: '48px', borderRadius: '11px', backgroundColor: '#fffdf8', border: `1.5px solid ${COLORS.soil200}`, alignItems: 'center', justifyContent: 'center' },
      [img(phIcon(icon, iconColor), 28, 28)],
    ),
    el({ fontFamily: 'Noto Sans', fontWeight: 600, fontSize: '20px', color: labelColor }, label),
  ]);
}

function frame(children, background) {
  return el(
    { position: 'relative', width: `${WIDTH}px`, height: `${HEIGHT}px`, backgroundColor: COLORS.soilPaper, backgroundImage: background, fontFamily: 'Noto Sans' },
    [...children, strip()],
  );
}

const GLOW = 'radial-gradient(circle at 76% 52%, #fbf1d6 0%, #f9f2e2 32%, #f7f3ea 62%)';

/** public/og/orchard.jpg — the card every Orchard page without a connector card uses. */
export async function orchardCard() {
  const treeW = 610;
  return frame(
    [
      img(await tree(treeW), treeW, Math.round(treeW * TREE_ASPECT), { position: 'absolute', right: '8px', top: '52px' }),
      el({ position: 'absolute', left: '58px', top: '48px' }, [wordmark({ size: 'md' })]),
      el({ position: 'absolute', left: '58px', top: '152px', width: '600px', flexDirection: 'column' }, [
        eyebrow({ icon: 'ph:tree', label: 'Orchard' }),
        // Explicit line breaks: left to wrap, "file / format" splits across lines.
        el(
          { marginTop: '30px', flexDirection: 'column', fontFamily: 'Petrona', fontWeight: 700, fontSize: '58px', lineHeight: 1.1, color: COLORS.soil900, letterSpacing: '-0.01em' },
          ['Query any service,', 'file format or model', 'in SQL.'].map(line => el({}, line)),
        ),
        el(
          { marginTop: '26px', width: '580px', fontFamily: 'Noto Sans', fontWeight: 400, fontSize: '23px', lineHeight: 1.5, color: COLORS.soil700 },
          'VGI connectors for DuckDB — live data, no pipelines.',
        ),
      ]),
    ],
    GLOW,
  );
}

/** A small pill, in the colours CloudflareBadge.astro / the hosted chip use on the site. */
function badge({ icon, label, color, bg, border }) {
  return el(
    { alignItems: 'center', gap: '7px', padding: '6px 14px', borderRadius: '9999px', backgroundColor: bg, border: `1.5px solid ${border}`, fontFamily: 'Noto Sans', fontWeight: 600, fontSize: '18px', color },
    [img(phIcon(icon, color), 19, 19), label],
  );
}

/**
 * One connector's card.
 * @param {{ name: string, headline: string, icon: string, tint: string, category?: string, blurb: string, cloudflare: boolean, demo: boolean, hosted: boolean }} c
 */
export async function connectorCard(c) {
  const tint = TINTS[c.tint] ?? TINTS.slate;
  const treeW = 400;
  const nameSize = c.name.length > 18 ? 48 : 56;
  // A headline long enough to wrap takes room from the description below it.
  const headlineSize = c.headline.length > 40 ? 28 : 31;
  const headlineWraps = c.headline.length > 46;
  const badges = [
    c.cloudflare && badge({ icon: 'ph:lightning-fill', label: 'Runs on Cloudflare', color: '#a8430b', bg: '#fff3e8', border: '#f6c7a0' }),
    c.demo && badge({ icon: 'ph:play-circle', label: 'Try it in your browser', color: COLORS.soil700, bg: SOIL_100, border: COLORS.soil300 }),
    c.hosted && badge({ icon: 'ph:cloud-check', label: 'Hosting available', color: '#3b5626', bg: '#dee8d1', border: '#b9cca3' }),
  ].filter(Boolean);
  return frame(
    [
      img(await tree(treeW), treeW, Math.round(treeW * TREE_ASPECT), { position: 'absolute', right: '22px', bottom: '40px', opacity: 0.95 }),
      el({ position: 'absolute', left: '58px', top: '48px' }, [wordmark({ size: 'md' })]),
      el({ position: 'absolute', right: '58px', top: '52px' }, [eyebrow({ icon: 'ph:tree', label: 'Orchard connector' })]),
      el({ position: 'absolute', left: '58px', top: '132px', width: '700px', flexDirection: 'column' }, [
        el({ alignItems: 'center', gap: '20px' }, [
          el(
            { width: '84px', height: '84px', borderRadius: '20px', backgroundColor: tint.tile, alignItems: 'center', justifyContent: 'center' },
            [img(phIcon(c.icon, tint.ink), 50, 50)],
          ),
          c.category
            ? el({ fontFamily: 'Noto Sans', fontWeight: 600, fontSize: '21px', color: tint.ink, letterSpacing: '0.04em', textTransform: 'uppercase' }, c.category)
            : el({}, []),
        ]),
        el(
          { marginTop: '20px', fontFamily: 'Petrona', fontWeight: 700, fontSize: `${nameSize}px`, lineHeight: 1.08, color: COLORS.soil900, letterSpacing: '-0.01em' },
          clip(c.name, 40),
        ),
        // The outcome line: what you get, in one breath (src/lib/orchard/outcome.ts).
        el(
          { marginTop: '12px', width: '680px', fontFamily: 'Petrona', fontWeight: 600, fontSize: `${headlineSize}px`, lineHeight: 1.2, color: FIELD_700 },
          clip(c.headline, 80),
        ),
        el(
          { marginTop: '14px', width: '660px', fontFamily: 'Noto Sans', fontWeight: 400, fontSize: '21px', lineHeight: 1.45, color: COLORS.soil700 },
          clip(c.blurb, headlineWraps ? 70 : 120),
        ),
        badges.length ? el({ marginTop: '22px', gap: '12px' }, badges) : el({}, []),
      ]),
    ],
    GLOW,
  );
}

/** A connector named on a category card: white pill, the connector's glyph in the category ink. */
function connectorPill({ name, icon }, ink) {
  return el(
    { alignItems: 'center', gap: '8px', padding: '7px 15px 7px 11px', borderRadius: '9999px', backgroundColor: '#fffdf8', border: `1.5px solid ${COLORS.soil200}`, fontFamily: 'Noto Sans', fontWeight: 600, fontSize: '19px', color: COLORS.soil900 },
    [img(phIcon(icon, ink), 21, 21), clip(name, 28)],
  );
}

/**
 * One category page's card (src/pages/og/categories/[category].jpg.ts). No counts:
 * a few connector names show what is inside instead.
 * @param {{ name: string, icon: string, tint: string, connectors: { name: string, icon: string }[] }} c
 */
export async function categoryCard(c) {
  const tint = TINTS[c.tint] ?? TINTS.slate;
  const treeW = 400;
  const headline = `${c.name} connectors for DuckDB`;
  const size = headline.length > 34 ? 50 : 58;
  return frame(
    [
      img(await tree(treeW), treeW, Math.round(treeW * TREE_ASPECT), { position: 'absolute', right: '22px', bottom: '40px', opacity: 0.95 }),
      el({ position: 'absolute', left: '58px', top: '48px' }, [wordmark({ size: 'md' })]),
      el({ position: 'absolute', right: '58px', top: '52px' }, [eyebrow({ icon: 'ph:tree', label: 'Orchard' })]),
      el({ position: 'absolute', left: '58px', top: '140px', width: '700px', flexDirection: 'column' }, [
        el(
          { width: '96px', height: '96px', borderRadius: '22px', backgroundColor: tint.tile, alignItems: 'center', justifyContent: 'center' },
          [img(phIcon(c.icon, tint.ink), 58, 58)],
        ),
        el(
          { marginTop: '26px', width: '680px', fontFamily: 'Petrona', fontWeight: 700, fontSize: `${size}px`, lineHeight: 1.1, color: COLORS.soil900, letterSpacing: '-0.01em' },
          clip(headline, 70),
        ),
        c.connectors.length
          ? el({ marginTop: '30px', width: '700px', flexWrap: 'wrap', gap: '10px' }, c.connectors.map(x => connectorPill(x, tint.ink)))
          : el({}, []),
      ]),
    ],
    GLOW,
  );
}
