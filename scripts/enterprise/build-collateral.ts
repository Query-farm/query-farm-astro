import { chromium } from 'playwright';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { enterpriseCollateral } from '../../src/data/enterprise-collateral';
import { enterpriseResources } from '../../src/data/enterprise';
import { enterprisePlaybook } from '../../sales/enterprise-playbook';
import { warehouseIntegrations, platformInterfaces, type IntegrationMark } from '../../src/data/enterprise-integrations';

const root = resolve(import.meta.dirname, '../..');
const publicDir = resolve(root, 'public/enterprise/downloads');
const reviewDir = resolve(root, '.cache/enterprise-collateral');
await mkdir(publicDir, { recursive: true });
await mkdir(reviewDir, { recursive: true });
const escape = (value: string) => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const imageData = async (path: string) => `data:${path.endsWith('.svg') ? 'image/svg+xml' : 'image/webp'};base64,${(await readFile(resolve(root, 'public', path.replace(/^\//, '')))).toString('base64')}`;
const mark = await imageData('/mark-strata-sun.svg');
const iconSet = JSON.parse(await readFile(resolve(root, 'node_modules/@iconify-json/simple-icons/icons.json'), 'utf8'));
const renderMark = async (brand: IntegrationMark) => {
  const icon = brand.icon ? iconSet.icons[brand.icon] : undefined;
  if (!brand.image && !icon) throw Error(`Missing integration logo: ${brand.name}`);
  const graphic = brand.image ? `<img src="${await imageData(brand.image)}" alt=""/>` : `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${icon.width ?? iconSet.width} ${icon.height ?? iconSet.height}" fill="currentColor" aria-hidden="true">${icon.body}</svg>`;
  return `<span class="integration-mark">${graphic}<span>${escape(brand.name)}</span></span>`;
};
const connections = `<div class="connections"><div><h2>Warehouses & databases</h2><div class="warehouse-marks">${(await Promise.all(warehouseIntegrations.map(renderMark))).join('')}</div></div><div class="platform"><img src="${mark}" alt=""/><h2>Query Farm</h2><p>Connect data.<br/>Define metrics.<br/>Control access.</p></div><div><h2>Applications, agents & analysts</h2><div class="consumer-marks">${(await Promise.all(platformInterfaces.map(async group => `<div>${(await Promise.all(group.marks.map(renderMark))).join('')}</div>`))).join('')}</div></div></div>`;
const browser = await chromium.launch({ headless: true });
const summaries: object[] = [];
try {
  for (const document of [...enterpriseCollateral, enterprisePlaybook]) {
    const internal = document.id === enterprisePlaybook.id;
    const resource = enterpriseResources.find(r => r.id === document.id);
    if (!internal && resource?.pages !== document.pages.length) throw Error(`Page count differs from resource listing: ${document.id}`);
    const slides = document.format === 'slides';
    const sheets = await Promise.all(document.pages.map(async (page, index) => `<section class="sheet ${page.dark ? 'dark' : ''}">
      <header><img src="${mark}" alt=""/><span>Query.Farm</span><small>${internal ? 'Internal · Sales working guide' : 'Enterprise platform'}</small></header>
      <main><h1>${escape(page.title)}</h1>${page.lead ? `<p class="lead">${escape(page.lead)}</p>` : ''}
      ${page.image ? `<img class="landscape" src="${await imageData(page.image)}" alt="Connected fields and olive groves"/>` : ''}
      ${page.connections ? connections : ''}
      <div class="sections ${(page.sections?.length ?? 0) > 4 ? 'many' : ''}">${(page.sections ?? []).map(section => `<section><h2>${escape(section.heading)}</h2>${section.body ? `<p>${escape(section.body).replaceAll('\n', '<br/>')}</p>` : ''}${section.bullets ? `<ul>${section.bullets.map(bullet => `<li>${escape(bullet)}</li>`).join('')}</ul>` : ''}</section>`).join('')}</div>
      ${page.note ? `<p class="note">${escape(page.note)}</p>` : ''}</main>
      <footer><a href="https://query.farm/enterprise/">query.farm/enterprise/</a><span>December 2026 · ${index + 1} / ${document.pages.length}</span></footer></section>`));
    const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escape(document.title)} | Query Farm</title><style>
      @page { size:${slides ? '13.333333in 7.5in' : 'Letter'};margin:0; }
      * { box-sizing:border-box; } body { margin:0;color:#252c22;background:#d9d9d0;font-family:Arial,Helvetica,sans-serif; }
      .sheet { width:${slides ? '1280' : '816'}px;height:${slides ? '720' : '1056'}px;padding:${slides ? '40px 52px 28px' : '42px 50px 30px'};background:#f5f0e5;display:flex;flex-direction:column;break-after:page;overflow:hidden; }
      .sheet:last-child { break-after:auto; } header { display:flex;align-items:center;gap:8px;flex-shrink:0;padding-bottom:20px; } header img { width:25px;height:25px; } header span { font-family:Georgia,serif;font-size:23px;font-weight:bold; } header small { margin-left:auto;font-size:12px;color:#53604d; }
      main { flex:1;min-height:0; } h1,h2,p,ul { margin:0; } h1 { font-family:Georgia,serif;font-weight:normal;font-size:${slides ? '49' : '37'}px;line-height:1.1;letter-spacing:-1px;max-width:${slides ? '29' : '28'}ch;margin:6px 0 20px; }
      .lead { font-size:${slides ? '23' : '18'}px;line-height:1.5;max-width:75ch;margin-bottom:22px; }
      .landscape { width:100%;height:${slides ? '270' : '158'}px;object-fit:cover;margin:0 0 22px; }
      .connections { display:grid;grid-template-columns:1.1fr .8fr 1fr;gap:${slides ? '40' : '24'}px;align-items:center;background:#e8e8d9;padding:${slides ? '26' : '18'}px;margin-bottom:20px; }
      .connections h2 { font:600 ${slides ? '18' : '13'}px/1.4 Arial,sans-serif;margin-bottom:${slides ? '24' : '14'}px; }
      .integration-mark { display:inline-flex;align-items:center;gap:7px;font-size:${slides ? '17' : '12'}px;line-height:1.3; }
      .integration-mark :is(img,svg) { width:${slides ? '30' : '21'}px;height:${slides ? '30' : '21'}px;flex-shrink:0;object-fit:contain; }
      .warehouse-marks { display:grid;grid-template-columns:1fr 1fr;gap:${slides ? '24' : '16'}px 10px; }
      .consumer-marks { display:grid;gap:${slides ? '24' : '16'}px; }.consumer-marks>div { display:flex;gap:14px;flex-wrap:wrap; }
      .platform { position:relative;border-inline:1px solid #b5bba7;padding-inline:14px;text-align:center; }.platform::before,.platform::after { content:'→';position:absolute;top:50%;color:#a53c27;font-size:20px; }.platform::before { right:100%;margin-right:5px; }.platform::after { left:100%;margin-left:5px; }
      .platform>img { width:${slides ? '42' : '30'}px;height:${slides ? '42' : '30'}px;margin-bottom:10px; }.platform h2 { font-family:Georgia,serif;font-size:${slides ? '26' : '19'}px;font-weight:normal;margin-bottom:10px; }.platform p { font-size:${slides ? '17' : '12'}px;line-height:1.6; }
      .sections { display:grid;gap:${slides ? '30' : '17'}px;${slides ? 'grid-template-columns:repeat(3,1fr);margin-top:32px;' : ''} }
      ${slides ? '.sections.many { gap:24px 30px;margin-top:25px; }' : '.sections.many { gap:13px; }'}
      .sections:has(>section:only-child) { grid-template-columns:1fr; }
      h2 { font-family:Georgia,serif;font-size:${slides ? '25' : '20'}px;font-weight:normal;line-height:1.2;margin-bottom:7px; }
      section section p,li { font-size:${slides ? '18' : '14.5'}px;line-height:${slides ? '1.5' : '1.48'};white-space:normal; }
      ul { padding-left:19px; } li+li { margin-top:4px; }
      .note { font-size:${slides ? '14' : '12'}px;line-height:1.5;border-top:1px solid #c8c8b5;padding-top:12px;margin-top:19px;color:#53604d; }
      footer { flex-shrink:0;display:flex;justify-content:space-between;gap:20px;border-top:1px solid #c8c8b5;padding-top:11px;margin-top:16px;font-size:11px;color:#53604d; } a { color:inherit;text-decoration:none; }
      .dark { background:#33412d;color:#f5f0e5; }.dark :is(header small,.note,footer) { color:#e2e6d5; }.dark .landscape { height:260px; }
      @media screen { .sheet { margin:20px auto;box-shadow:0 5px 25px #0002; } }
      @media print { body { background:#f5f0e5; } * { -webkit-print-color-adjust:exact;print-color-adjust:exact; } }
    </style></head><body>${sheets.join('')}</body></html>`.replace(/[\t ]+$/gm, '') + '\n';
    const page = await browser.newPage({ viewport: { width: slides ? 1280 : 816, height: slides ? 720 : 1056 } });
    await page.setContent(html, { waitUntil: 'load' });
    await page.emulateMedia({ media: 'print' });
    await page.evaluate(() => globalThis.document.fonts.ready);
    const overflow = await page.locator('.sheet').evaluateAll(sheets => sheets.flatMap((sheet, index) => {
      const main = sheet.querySelector('main')!;
      return main.scrollHeight > main.clientHeight + 2 ? [{ page: index + 1, overflow: main.scrollHeight - main.clientHeight }] : [];
    }));
    if (overflow.length) throw Error(`${document.id} layout overflow: ${JSON.stringify(overflow)}`);
    const filename = `query-farm-${document.id}`;
    const target = internal ? resolve(root, 'sales', `${filename}.pdf`) : resolve(publicDir, `${filename}.pdf`);
    await page.pdf({ path: target, printBackground: true, preferCSSPageSize: true, tagged: true, outline: true });
    await writeFile(resolve(internal ? resolve(root, 'sales') : reviewDir, `${filename}.html`), html);
    await page.locator('.sheet').first().screenshot({ path: resolve(reviewDir, `${filename}.png`) });
    await page.close();
    summaries.push({ document: document.id, pages: document.pages.length, file: target, overflow: false });
  }
} finally { await browser.close(); }
await writeFile(resolve(reviewDir, 'validation.json'), JSON.stringify(summaries, null, 2) + '\n');
console.log(JSON.stringify(summaries, null, 2));
