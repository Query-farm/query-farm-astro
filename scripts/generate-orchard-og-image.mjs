#!/usr/bin/env node
// Writes public/og/orchard.jpg — the Open Graph card for every Orchard page that
// has no card of its own (landing, directory, categories, Hosted, Publish). Run
// explicitly and commit the result, like the other generate-*-og-image scripts.
// Per-connector cards are not written here: src/pages/og/connectors/[slug].jpg.ts
// renders them during `npm run build` from the same scripts/og-images/orchard.mjs.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { renderToPng } from './og-images/render.mjs';
import { orchardCard } from './og-images/orchard.mjs';

const OUT = fileURLToPath(new URL('../public/og/orchard.jpg', import.meta.url));
const png = await renderToPng(await orchardCard());
writeFileSync(OUT, await sharp(png).jpeg({ quality: 86, mozjpeg: true }).toBuffer());
console.log(`Wrote ${OUT}`);
