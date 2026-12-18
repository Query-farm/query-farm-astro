// Render the article card with the same invoice lines used in the page viewer.
import { readFile, writeFile } from 'node:fs/promises';
import sharp from 'sharp';
import { renderToPng, wordmark, COLORS, WIDTH, HEIGHT } from './og-images/render.mjs';

const lines = JSON.parse(await readFile(new URL('../src/components/blog/pdf/items.json', import.meta.url)));
const order = lines.filter(item => item.invoice_number === '00074');
const amount = line => Math.round(Number(line.unit_price) * 100) * line.quantity;
const dollars = cents => '$' + (cents / 100).toFixed(2);
const box = (children, style = {}) => ({ type: 'div', props: { style: { display: 'flex', ...style }, children } });
const row = { justifyContent: 'space-between', alignItems: 'center' };
const title = { fontFamily: 'Petrona', fontWeight: 600 };
const card = box([
  box([wordmark({ size: 'md' }), box('ORCHARD    /    PDF CATALOG', {
    fontSize: 20, fontWeight: 600, letterSpacing: 2, color: COLORS.sun700,
  })], row),
  box('Extract PDF invoices in DuckDB', { ...title, fontSize: 74, letterSpacing: -2 }),
  box([
    box('Hill Farm    /    Invoice 00074', { ...title, fontSize: 42, marginBottom: 14 }),
    ...order.map(line => box([
      box('PAGE ' + line.page, { fontSize: 20, fontWeight: 600, letterSpacing: 2, color: '#f8da95', width: 170 }),
      box(line.description, { width: 270 }),
      box(line.quantity + ' × ' + dollars(amount(line) / line.quantity), { flexGrow: 1 }),
      box(dollars(amount(line))),
    ], { ...row, fontSize: 30, padding: '14px 0', borderTop: '1px solid #769079' })),
    box([box('Invoice total'), box(dollars(order.reduce((sum, line) => sum + amount(line), 0)))],
      { ...row, fontWeight: 600, fontSize: 37, paddingTop: 15, borderTop: '2px solid #f8da95', color: '#ffe29e' }),
  ], { flexDirection: 'column', backgroundColor: '#254837', color: '#fffef6', padding: '30px 44px', borderRadius: 24 }),
], {
  width: WIDTH, height: HEIGHT, padding: '42px 58px 52px', flexDirection: 'column', justifyContent: 'space-between',
  color: COLORS.soil900, backgroundColor: COLORS.soilPaper, fontFamily: 'Noto Sans',
});
const image = await renderToPng(card);
await writeFile(new URL('../public/media/posts/duckdb-pdf-records/social.jpg', import.meta.url),
  await sharp(image).jpeg({ quality: 92, mozjpeg: true }).toBuffer());
