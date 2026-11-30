// One Open Graph card per Orchard category page, rendered at build time — the
// category counterpart of ../connectors/[slug].jpg.ts (see src/lib/orchard/og.ts).
import type { APIRoute, GetStaticPaths } from 'astro';
import sharp from 'sharp';
import { categories, workersInCategory } from '../../../data/vgi-workers';
import { RECOGNISABLE_CONNECTORS } from '../../../components/orchard/landing/landing-data';
import { categoryCardData } from '../../../lib/orchard/og';
// Plain-JS generator modules shared with scripts/ (allowJs infers their types).
import { renderToPng } from '../../../../scripts/og-images/render.mjs';
import { categoryCard } from '../../../../scripts/og-images/orchard.mjs';

// Same filter as pages/products/orchard/connectors/category/[category].astro.
export const getStaticPaths: GetStaticPaths = () =>
  categories.filter(c => workersInCategory(c.id).length > 0).map(c => ({ params: { category: c.id }, props: { category: c } }));

export const GET: APIRoute = async ({ props }) => {
  const { category } = props as { category: (typeof categories)[number] };
  const data = categoryCardData(category, workersInCategory(category.id), RECOGNISABLE_CONNECTORS);
  const png: Buffer = await renderToPng(await categoryCard(data));
  const jpg = await sharp(png).jpeg({ quality: 82, mozjpeg: true }).toBuffer();
  return new Response(new Uint8Array(jpg), { headers: { 'Content-Type': 'image/jpeg' } });
};
