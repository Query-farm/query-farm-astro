import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { renderToPng, wordmark, COLORS, WIDTH, HEIGHT } from './og-images/render.mjs';

const dir = new URL('../public/media/posts/duckdb-kdb-files/', import.meta.url);
const art = await sharp(fileURLToPath(new URL('ticker-1800.webp', dir))).resize(WIDTH).png().toBuffer();
const block = (children, style) => ({ type: 'div', props: { style: { display: 'flex', ...style }, children } });
const card = block([
  block([wordmark({ size: 'md' }), block('ORCHARD', {
    fontSize: 18, fontWeight: 600, letterSpacing: 3, color: COLORS.sun700,
  })], { alignItems: 'center', justifyContent: 'space-between', padding: '14px 42px 0' }),
  block('Query kdb+ files in DuckDB', {
    fontFamily: 'Petrona', fontSize: 59, fontWeight: 600, letterSpacing: -1.5, paddingLeft: 40, paddingBottom: 12,
  }),
  { type: 'img', props: { width: WIDTH, height: 500, src: 'data:image/png;base64,' + art.toString('base64') } },
], {
  width: WIDTH, height: HEIGHT, flexDirection: 'column', justifyContent: 'space-between',
  color: COLORS.soil900, backgroundColor: COLORS.soilPaper, fontFamily: 'Noto Sans',
});

const png = await renderToPng(card);
await writeFile(new URL('social.jpg', dir), await sharp(png).jpeg({ quality: 92, mozjpeg: true }).toBuffer());
