// One Open Graph card per Orchard connector, rendered at build time — see
// src/lib/orchard/og.ts. JPEG rather than PNG: the Orchard illustration makes a
// PNG ~270 KB, the JPEG ~50 KB.
import type { APIRoute, GetStaticPaths } from 'astro';
import sharp from 'sharp';
import { workers, type Worker } from '../../../data/vgi-workers';
import { connectorCardData } from '../../../lib/orchard/og';
// Plain-JS generator modules shared with scripts/ (allowJs infers their types).
import { renderToPng } from '../../../../scripts/og-images/render.mjs';
import { connectorCard } from '../../../../scripts/og-images/orchard.mjs';

export const getStaticPaths: GetStaticPaths = () => workers.map(w => ({ params: { slug: w.slug }, props: { worker: w } }));

export const GET: APIRoute = async ({ props }) => {
  const { worker } = props as { worker: Worker };
  const png: Buffer = await renderToPng(await connectorCard(connectorCardData(worker)));
  const jpg = await sharp(png).jpeg({ quality: 82, mozjpeg: true }).toBuffer();
  return new Response(new Uint8Array(jpg), { headers: { 'Content-Type': 'image/jpeg' } });
};
