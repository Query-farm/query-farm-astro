// Import the verified film, example bundle and DuckDB output from the sibling video project.
// Run sh verify.sh and npm run render in that project before refreshing the article.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(process.argv[2] || '../vgi-pdf-extractor-video');
const media = 'public/media/posts/duckdb-pdf-records/folder';
const read = file => readFileSync(resolve(root, file), 'utf8');
const json = file => JSON.parse(read(file));
const archive = resolve(root, 'out/pdf-extractor-examples.zip');
const sql = execFileSync('unzip', ['-p', archive, 'story.sql'], { encoding: 'utf8' });
assert.equal(sql, read('story.sql'));
const { version } = JSON.parse(readFileSync('src/data/pdf-aviation.generated.json', 'utf8'));
const location = "LOCATION 'github-auto://Query-farm/vgi-pdf-extractor@v" + version + "'";
assert.equal(sql.split(location).length, 4);
assert.ok(read('render.mjs').includes(location), 'The film must show the same pinned ATTACH as the download.');
for (const file of ['reports/december-2024.pdf', 'reports/january-2025.pdf', 'upsets.pdf']) {
  const pdf = execFileSync('unzip', ['-p', archive, file], { maxBuffer: 8 * 1024 * 1024 });
  assert.ok(pdf.equals(readFileSync(resolve(root, 'assets', file))), file);
}
const statements = sql.replace(/^--.*$/gm, '').split(';').filter(s => s.trim()).map(s => s.trim() + ';');
const setup = statements.slice(0, 4).join('\n');
const [, , , , , rates, audit, operator, review, single, auto] = statements;
assert.match(setup, /SHOW TABLES FROM flights.tables;/);
assert.match(rates, /GROUP BY filename, _page/);
assert.match(audit, /checked_columns/);
assert.match(operator, /PSA AIRLINES/);
assert.match(review, /status = 'review'/);
assert.match(auto, /layout := 'auto'/);
const rows = json('assets/monthly.json');
const checks = json('assets/checks.json');
const log = read('tmp/verified.log').split(/\r?\n/);
for (const row of rows) {
  assert.ok(log.includes(Object.values(row).join('|')));
  assert.equal(Number((100 * row.cancelled / row.scheduled).toFixed(2)), row.pct);
}
assert.deepEqual(checks.map(c => c.total_status), ['matched', 'matched']);
assert.ok(log.includes('100|50'));
const transcript = json('lines.json');
const subtitles = read('out/pdf-extractor.vtt').split('\n').filter(l => l && !l.includes('-->') && l !== 'WEBVTT');
assert.equal(subtitles.join(' '), transcript.join(' '));
const duration = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', resolve(root, 'out/pdf-extractor-web.mp4')]));
assert.equal(Math.round(duration), json('tmp/timing.json').total);
mkdirSync(media, { recursive: true });
// Use WebVTT in the page. A second in-band subtitle track creates duplicate options in Safari.
execFileSync('ffmpeg', [
  '-v', 'error', '-y', '-i', resolve(root, 'out/pdf-extractor-web.mp4'),
  '-map', '0:v', '-map', '0:a', '-c', 'copy', '-movflags', '+faststart', resolve(media, 'pdf-extractor-web.mp4'),
]);
for (const file of ['poster.jpg', 'pdf-extractor.vtt', 'pdf-extractor-examples.zip']) {
  copyFileSync(resolve(root, 'out', file), resolve(media, file));
}
writeFileSync('src/data/pdf-folder.generated.json', JSON.stringify({
  duration: Math.round(duration), setup, rates, audit, operator, review, single, auto, rows, checks, transcript,
}, null, 2) + '\n');
