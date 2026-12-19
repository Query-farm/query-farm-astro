// Run from the site root with Playwright Chromium and ffmpeg. The inputs are
// snapshots of the article queries, so a new upstream release cannot change a clip.
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import lessons from '../../src/data/agent-tutorials.json' with { type: 'json' };
import snapshots from './agent-results.json' with { type: 'json' };

const media = 'public/media/agent-tutorials';
const work = mkdtempSync(join(tmpdir(), 'agent-walkthrough-'));
const asset = (path, type) => 'data:' + type + ';base64,' + readFileSync(path).toString('base64');
const font = name => asset('scripts/og-images/fonts/' + name + '-600.ttf', 'font/ttf');
const styles = `
  @font-face {font-family:Petrona;src:url(${font('Petrona')})}
  @font-face {font-family:Noto;src:url(${font('NotoSans')})}
  * {box-sizing:border-box}
  body {margin:0;background:#faf5e9;color:#271f15;font:28px Noto;font-variant-numeric:tabular-nums}
  header {display:flex;align-items:center;gap:14px;margin:40px 64px 0;font:38px Petrona}
  header span {margin-left:auto;font:25px Noto;color:#45632f}
  main {height:554px;display:flex;flex-direction:column;justify-content:center;gap:32px;margin:0 64px}
  .cover {display:grid;grid-template-columns:1.2fr 1fr;align-items:center;gap:8px}
  .cover img {width:100%}
  .cover p {color:#45632f;font:28px/1.3 Noto;margin:24px 0 0;text-wrap:balance}
  h1 {font:64px/1.05 Petrona;letter-spacing:-2px;margin:0;text-wrap:balance}
  small {display:block;color:#825617;font:24px Noto;letter-spacing:2px;text-transform:uppercase;margin-bottom:24px}
  blockquote {font:52px/1.19 Petrona;margin:0;max-width:1100px}
  .ask {background:#efe8d5;border-left:10px solid #b27a2f;padding:40px 46px}
  .build {gap:16px}
  .build small {margin:0}
  .build p {font:30px/1.3 Noto;color:#354a28;margin:0;text-wrap:balance}
  pre {margin:0;padding:30px 36px;background:#1a1512;color:#f4ece0;border-radius:20px;margin:0;font:30px/1.32 ui-monospace,monospace}
  b {font-weight:inherit;color:#f4c875}
  table {border-spacing:0;overflow:hidden;border-radius:16px;border:1px solid #d8cebc;background:#fffdf7;font:32px Noto}
  th,td {padding:13px 24px;text-align:left}
  th {color:#fffdf7;background:#405b38;font-size:28px}
  tr:nth-child(odd) td {background:#efefdf}
  .insight {font:33px/1.3 Noto;text-wrap:balance;color:#354a28}
`;
const browser = await chromium.launch();
try {
  const page = await browser.newPage({viewport:{width:1280,height:720}});
  for (const [slug, lesson] of Object.entries(lessons)) {
    if (process.argv[2] && process.argv[2] !== slug) continue;
    const base = media + '/' + slug;
    const {sql, columns, rows} = snapshots[slug];
    await page.setContent(`<style>${styles}</style>
      <header><img width="44" src="${asset('public/mark-strata-sun.svg','image/svg+xml')}">Query.Farm<span></span></header>
      <main class="cover"><div><h1></h1><p></p></div>
        <img src="${asset(base+'.svg','image/svg+xml')}"></main>
      <main hidden><div class="ask"><small>Prompt · in brief</small><blockquote></blockquote></div></main>
      <main hidden class="build"><small></small><pre></pre><p></p></main>
      <main hidden class="query"><pre></pre></main>
      <main hidden><table></table><div class="insight"></div></main>`);
    await page.evaluate(async ({lesson, sql, columns, rows}) => {
      const find = selector => document.querySelector(selector);
      find('header span').textContent = lesson.label;
      find('h1').textContent = lesson.title;
      find('.cover p').textContent = lesson.question;
      find('blockquote').textContent = lesson.brief;
      find('.insight').textContent = lesson.answer;
      find('.build small').textContent = lesson.step;
      find('.build pre').textContent = lesson.excerpt;
      find('.build p').textContent = lesson.note;
      const pre = find('.query pre');
      for (const [i, part] of sql.split(/\b(SELECT|FROM|AS|GROUP BY|ORDER BY|WHERE|HAVING|AND|WITH|LIMIT|CROSS JOIN|DESC|NOT|NULL|IS|OR)\b/g).entries()) {
        const node = document.createElement(i % 2 ? 'b' : 'span');
        node.textContent = part;
        pre.append(node);
      }
      [columns, ...rows].forEach((record, i) => {
        const tr = find('table').insertRow();
        for (const value of record) {
          const cell = document.createElement(i === 0 ? 'th' : 'td');
          cell.textContent = value ?? 'NULL';
          tr.append(cell);
        }
      });
      await document.fonts.ready;
      await Promise.all([...document.images].map(img => img.decode()));
    }, {lesson, sql, columns, rows});
    const paths = [];
    for (let frame = 0; frame < 5; frame++) {
      await page.evaluate(async frame => {
        const scenes = [...document.querySelectorAll('main')];
        scenes.forEach((scene, i) => scene.style.display = i === frame ? '' : 'none');
        await document.fonts.ready;
        const scene = scenes[frame];
        const code = scene.querySelector('pre');
        if (code) {
          for (let size = 35; size >= 20; size--) {
            code.style.fontSize = size + 'px';
            if (code.scrollWidth <= code.clientWidth && code.scrollHeight <= (frame === 2 ? 380 : 540)) break;
          }
        }
        if (scene.scrollWidth > scene.clientWidth || scene.scrollHeight > scene.clientHeight ||
          (code && code.scrollWidth > code.clientWidth)) throw Error('Clipped frame ' + frame);
      }, frame);
      // Reveal the worker excerpt in stages, keeping the lines in place.
      if (frame === 2) {
        await page.evaluate(() => {
          const code = document.querySelector('.build pre');
          const lines = code.textContent.split('\n');
          code.replaceChildren(...lines.map((line, i) => {
            const span = document.createElement('span');
            span.textContent = line + (i + 1 === lines.length ? '' : '\n');
            return span;
          }));
        });
        for (let stage = 1; stage <= 3; stage++) {
          await page.evaluate(stage => {
            const lines = document.querySelectorAll('.build pre span');
            lines.forEach((line, i) => line.style.visibility = i < lines.length * stage / 3 ? 'visible' : 'hidden');
          }, stage);
          paths.push(join(work, 'build-' + stage + '.png'));
          await page.screenshot({path: paths.at(-1)});
        }
      } else {
        paths.push(join(work, frame + '.png'));
        await page.screenshot({path: paths.at(-1)});
      }
      if (!frame) await page.screenshot({path:base+'.jpg',quality:92});
    }
    // 34 seconds from brief to result, with cuts between the three code frames.
    const durations = [3, 5, 1, 1, 6, 10, 8];
    const inputs = paths.flatMap((path, i) => ['-framerate','20','-loop','1','-t',String(durations[i]),'-i',path]);
    execFileSync('ffmpeg', ['-loglevel','error','-y',...inputs,'-filter_complex',
      paths.map((_, i) => `[${i}:v]`).join('') + `concat=n=${paths.length}:v=1:a=0,format=yuv420p`,
      '-c:v','libx264','-threads','4','-crf','17','-movflags','+faststart',base+'.mp4']);
    console.log('Rendered',slug);
  }
} finally {
  await browser.close();
  rmSync(work, {recursive:true, force:true});
}
