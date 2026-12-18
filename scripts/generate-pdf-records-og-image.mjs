// Reuse the source excerpts from the article for the social image.
import { readFile, writeFile } from 'node:fs/promises';
import sharp from 'sharp';
import { renderToPng, wordmark, COLORS, WIDTH, HEIGHT } from './og-images/render.mjs';

const dir = new URL('../public/media/posts/duckdb-pdf-records/', import.meta.url);
const box = (children, style = {}) => ({ type: 'div', props: { style: { display: 'flex', ...style }, children } });
const row = { justifyContent: 'space-between', alignItems: 'center' };
async function source(title, file, width, height) {
  const pixels = await readFile(new URL(file, dir));
  return box([
    box(title, { fontWeight: 600, fontSize: 27, color: '#f9e5b0', paddingBottom: 22 }),
    { type: 'img', props: { width, height, src: 'data:image/png;base64,' + pixels.toString('base64') } },
  ], { flexDirection: 'column', height: 330, backgroundColor: '#234535', borderRadius: 18, padding: 26 });
}
const card = box([
  box([wordmark({ size: 'md' }), box('ORCHARD    /    PDF EXTRACTOR', {
    fontSize: 20, fontWeight: 600, letterSpacing: 2, color: COLORS.sun700,
  })], row),
  box('Query PDF tables and records in DuckDB', { fontFamily: 'Petrona', fontWeight: 600, fontSize: 56, letterSpacing: -1.5 }),
  box([await source('Tables   /   US DOT', 'carriers.png', 485, 226),
    await source('Records   /   NASA', 'detail.png', 480, 197)], row),
], {
  width: WIDTH, height: HEIGHT, padding: '42px 52px 52px', flexDirection: 'column', justifyContent: 'space-between',
  color: COLORS.soil900, backgroundColor: COLORS.soilPaper, fontFamily: 'Noto Sans',
});
const image = await renderToPng(card);
await writeFile(new URL('social.jpg', dir), await sharp(image).jpeg({ quality: 92, mozjpeg: true }).toBuffer());
