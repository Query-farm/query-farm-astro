import { readFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import satori from 'satori';
import sharp from 'sharp';

const root = new URL('../', import.meta.url);
const font = name => readFile(new URL(`scripts/og-images/fonts/${name}.ttf`, root));
const [display, sans] = await Promise.all([font('Petrona-600'), font('NotoSans-400')]);
const node = (type, style, children) => ({ type, props: { style, children } });
const tree = node('div', {
  width: 600, height: 630, display: 'flex', flexDirection: 'column',
  padding: '50px 48px', background: '#a53c27', color: '#f5f0e5',
}, [
  node('div', { fontFamily: 'Petrona', fontSize: 34 }, 'Query.Farm'),
  node('div', { fontFamily: 'Noto Sans', fontSize: 16, letterSpacing: 2, marginTop: 52 }, 'DATA PLATFORM TOOLS & SERVICES'),
  node('div', { fontFamily: 'Petrona', fontSize: 76, lineHeight: 1.04, marginTop: 26 }, 'Connect your data. Put it to work.'),
  node('div', { fontFamily: 'Noto Sans', fontSize: 22, lineHeight: 1.6, marginTop: 26 }, 'Orchard connectors. VGI. DuckDB extensions. Custom engineering.'),
]);
const svg = await satori(tree, { width: 600, height: 630, fonts: [
  { name: 'Petrona', data: display, weight: 600 },
  { name: 'Noto Sans', data: sans, weight: 400 },
] });
const landscape = await sharp(fileURLToPath(new URL('public/media/fieldwork/landscape-1536.webp', root)))
  .resize(600, 630, { fit: 'cover', position: 'centre' }).toBuffer();
await mkdir(new URL('public/og/', root), { recursive: true });
await sharp({ create: { width: 1200, height: 630, channels: 3, background: '#a53c27' } })
  .composite([{ input: Buffer.from(svg), left: 0, top: 0 }, { input: landscape, left: 600, top: 0 }])
  .jpeg({ quality: 88 }).toFile(fileURLToPath(new URL('public/og/query-farm-platform.jpg', root)));
console.log('Generated /og/query-farm-platform.jpg (1200 × 630)');
