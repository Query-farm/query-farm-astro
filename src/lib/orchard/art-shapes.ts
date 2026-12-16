// All scenes share the library's 360 × 180 drawing area. The same geometry is
// used for the decorative thumbnail, the labelled figure and the social image.
import type { TutorialCell as Cell } from '../../data/tutorial-fixtures';

export interface TutorialArt {
  drawing: string;
  alt: string;
}
const ink = '#342a20',
  green = '#45632f',
  pine = '#304923',
  gold = '#efbf61',
  rust = '#9b4928',
  paper = '#fffdf5',
  sage = '#dce5ca',
  wheat = '#ebd9ae',
  muted = '#685b44',
  rule = '#d9cfb5',
  blue = '#246764';

function text(x: number, y: number, value: Cell, size = 14, color = ink, anchor = 'middle', weight = 600) {
  const label = String(value ?? '—')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
  return `<text x="${x}" y="${y}" text-anchor="${anchor}" fill="${color}" font-weight="${weight}" font-size="${size}">${label}</text>`;
}
const rect = (x: number, y: number, w: number, h: number, fill = paper, r = 9) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`;
const dot = (x: number, y: number, r: number, fill: string) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const path = (d: string, stroke = green, width = 2, fill = 'none', dash = 'none') =>
  `<path d="${d}" stroke="${stroke}" stroke-width="${width}" fill="${fill}" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="${dash}"/>`;
const chip = (x: number, y: number, w: number, label: Cell, bg = green, fg = paper) =>
  rect(x - w / 2, y - 14, w, 28, bg, 14) + text(x, y + 5, label, 13, fg);
const arrow = (x: number, y: number, w: number, color = green) => path(`M${x} ${y}h${w}m-6 -6l6 6-6 6`, color, 2.5);
const tick = (x: number, y: number, ok: boolean) =>
  dot(x, y, 10, ok ? green : wheat) +
  path(ok ? `M${x - 4} ${y}l3 3 5-6` : `M${x - 3} ${y - 3}l6 6m-6 0l6-6`, ok ? paper : rust, 2);
const repeat = (n: number, draw: (i: number) => string) => Array.from({ length: n }, (_, i) => draw(i)).join('');
const halo = (fill = sage) => dot(180, 90, 84, fill);
const day = (date: Cell) =>
  new Date(String(date)).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const dollars = (v: Cell) => '$' + Number(v).toLocaleString('en-US', { maximumFractionDigits: 3 });
const search = (x: number, y: number) =>
  dot(x, y, 9, green) + dot(x, y, 6, paper) + path(`M${x + 6} ${y + 6}l7 7`, green, 3);
const rows = (data: Cell[][], draw: (row: Cell[], i: number) => string) => data.map(draw).join('');
const scene = (alt: string, drawing: string): TutorialArt => ({ alt, drawing });

export {
  ink,
  green,
  pine,
  gold,
  rust,
  paper,
  sage,
  wheat,
  muted,
  rule,
  blue,
  text,
  rect,
  dot,
  path,
  chip,
  arrow,
  tick,
  repeat,
  day,
  dollars,
  search,
  rows,
  scene,
  halo,
};
