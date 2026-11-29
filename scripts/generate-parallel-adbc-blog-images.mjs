import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import opentype from '@shuding/opentype.js';
import sharp from 'sharp';
import { renderToPng, wordmark, COLORS, WIDTH, HEIGHT } from './og-images/render.mjs';

// Run explicitly; the article uses the committed SVGs and social card.
const slug = 'automatic-parallel-adbc-scans';
const diagrams = new URL(`../public/blog/${slug}/`, import.meta.url);
const social = new URL(`../public/media/posts/${slug}/`, import.meta.url);
mkdirSync(diagrams, { recursive: true });
mkdirSync(social, { recursive: true });
const fonts = Object.fromEntries([
  ['body', 'NotoSans-400.ttf'], ['bold', 'NotoSans-600.ttf'], ['display', 'Petrona-600.ttf'],
].map(([key, file]) => {
  const bytes = readFileSync(new URL(`og-images/fonts/${file}`, import.meta.url));
  return [key, opentype.parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength))];
}));
const ink = COLORS.soil900, muted = COLORS.soil700, paper = COLORS.soilPaper;
const rule = '#b7aa94', green = '#45632f', paleGreen = '#e7efd9';
const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
const text = (x, y, content, size = 18, face = 'body', color = ink) =>
  `<g aria-label="${escape(content)}"><path d="${fonts[face].getPath(content, x, y, size).toPathData(2)}" fill="${color}"/></g>`;
const centered = (x, y, content, size = 18, face = 'body', color = ink) =>
  text(x - fonts[face].getAdvanceWidth(content, size) / 2, y, content, size, face, color);
const box = (x, y, w, h, fill = '#fffdf7', stroke = rule) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" fill="${fill}" stroke="${stroke}"/>`;
const line = (d, arrow = true) =>
  `<path d="${d}" fill="none" stroke="${green}" stroke-width="2"${arrow ? ' marker-end="url(#arrow)"' : ''}/>`;
const description = 'One table query executes once and produces three partition tokens. DuckDB workers read those tokens on separate ADBC connections. Each worker owns an independent Arrow stream. This example assumes the pipeline and thread budget allow three readers.';
function svg(width, height, parts) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="title desc"><title id="title">One execution, independent Arrow streams</title><desc id="desc">${description}</desc><defs><marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M1 1 9 5 1 9" fill="none" stroke="${green}" stroke-width="1.5"/></marker></defs><rect width="${width}" height="${height}" rx="12" fill="${paper}"/>${parts.join('\n')}</svg>\n`;
}

const desktop = svg(900, 570, [
  text(34, 42, 'One execution. Independent Arrow streams.', 29, 'display'),
  text(34, 70, 'Example: three driver-provided partitions, with capacity for three readers.', 16, 'body', muted),
  box(200, 99, 500, 76, '#f6ddab'),
  centered(450, 129, 'Execute the table query once', 21, 'bold'),
  centered(450, 155, 'AdbcStatementExecutePartitions', 16, 'body', muted),
  line('M450 175V198', false), line('M165 218V198H735V218', false), line('M450 198V218', false),
  ...[165, 450, 735].flatMap((x, index) => [
    box(x - 105, 218, 210, 48), centered(x, 248, `Partition token ${index + 1}`, 18, 'bold'),
    line(`M${x} 266V307`),
    box(x - 125, 314, 250, 120, paleGreen, green),
    centered(x, 342, `DuckDB reader ${index + 1}`, 20, 'bold'),
    centered(x, 370, `Own connection ${String.fromCharCode(65 + index)}`, 17),
    centered(x, 396, 'ReadPartition: Arrow stream', 15, 'body', muted),
    line(`M${x} 434V465`, false),
  ]),
  line('M165 465H735', false), line('M450 465V485'),
  box(200, 491, 500, 52, ink, ink),
  centered(450, 524, 'DuckDB finishes the local query', 20, 'bold', paper),
]);
writeFileSync(new URL('partition-readers.svg', diagrams), desktop);

writeFileSync(new URL('partition-readers-mobile.svg', diagrams), svg(400, 650, [
  text(22, 36, 'One execution.', 28, 'display'),
  text(22, 68, 'Independent Arrow streams.', 25, 'display'),
  box(22, 94, 356, 83, '#f6ddab'),
  centered(200, 126, 'Execute the table query once', 20, 'bold'),
  centered(200, 153, 'ExecutePartitions: three tokens', 16),
  text(22, 208, 'Example: capacity for three readers', 15, 'body', muted),
  line('M63 177V188H12V478', false),
  ...[238, 338, 438].flatMap((y, index) => [
    line(`M12 ${y + 40}H22`, false),
    box(22, y + 18, 82, 44), centered(63, y + 46, `Token ${index + 1}`, 16, 'bold'),
    line(`M104 ${y + 40}H133`),
    box(142, y, 236, 83, paleGreen, green),
    text(158, y + 26, `DuckDB reader ${index + 1}`, 18, 'bold'),
    text(158, y + 49, `Own connection ${String.fromCharCode(65 + index)}`, 16),
    text(158, y + 71, 'Independent Arrow stream', 14, 'body', muted),
    line(`M378 ${y + 40}H389`, false),
  ]),
  line('M389 278V540H200V554'),
  box(22, 561, 356, 65, ink, ink),
  centered(200, 588, 'All streams feed DuckDB’s', 18, 'bold', paper),
  centered(200, 612, 'local query pipeline', 18, 'bold', paper),
]));

// The generated lead illustration is committed; rebuilding the social card
// uses that asset and the article's title without another image-generation call.
const article = readFileSync(new URL(`../src/content/blog/${slug}.md`, import.meta.url), 'utf8');
const title = JSON.parse(article.match(/^title: (".*")$/m)[1]);
const art = await sharp(readFileSync(new URL('artwork.webp', social)))
  .resize(1200, 400).png().toBuffer();
const card = { type: 'div', props: {
  style: { display: 'flex', position: 'relative', flexDirection: 'column', width: WIDTH, height: HEIGHT, padding: '36px 54px 0', backgroundColor: paper, color: ink, fontFamily: 'Noto Sans' },
  children: [
    { type: 'div', props: { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between' }, children: [
      wordmark({ size: 'sm' }),
      { type: 'div', props: { style: { fontSize: 17, color: COLORS.sun700, fontWeight: 600 }, children: 'DUCKDB / EXTENSION UPDATE' } },
    ] } },
    { type: 'div', props: { style: { fontFamily: 'Petrona', fontWeight: 600, fontSize: 62, lineHeight: 1.08, marginTop: 28 }, children: title } },
    { type: 'div', props: { style: { fontSize: 24, color: muted, marginTop: 12 }, children: 'One result. Several readers. Automatically.' } },
    { type: 'img', props: {
      src: `data:image/png;base64,${art.toString('base64')}`, width: 1200, height: 400,
      style: { position: 'absolute', bottom: 0, left: 0 },
    } },
  ],
} };
writeFileSync(new URL('social.png', social), await renderToPng(card));
console.log(`Generated responsive partition diagrams and ${slug}/social.png`);
