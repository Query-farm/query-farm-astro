import { marketsArt } from './markets-art';
import { developerArt } from './developer-art';
import { weatherArt } from './weather-art';
import { searchArt } from './search-art';
import type { TutorialCell as Cell, TutorialFixture } from '../../data/tutorial-fixtures';
import {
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
  type TutorialArt,
} from './art-shapes';
export type { TutorialArt } from './art-shapes';

export function drawTutorial(demo: TutorialFixture): TutorialArt {
  if (demo.series === 'orchard-growth') {
    const art = marketsArt(demo) ?? developerArt(demo) ?? weatherArt(demo) ?? searchArt(demo);
    if (!art) throw new Error('Missing Orchard illustration for ' + demo.slug);
    return art;
  }
  const data = demo.sampleTables?.[0]?.rows;
  const first = demo.examples[0]?.expectedRows;
  const result = demo.examples[2]?.expectedRows;
  if (!data || !first || !result) throw new Error('Missing illustration data for ' + demo.slug);
  switch (demo.slug) {
    case 'duckdb-berlin-temperature-range': {
      const peak = Math.max(...data.map(([, high]) => Number(high)));
      const low = Math.min(...data.map(([, , low]) => Number(low)));
      const top = (n: Cell) => 46 + ((peak - Number(n)) * 71) / (peak - low || 1);
      return scene(
        'Berlin forecast highs and lows in degrees Celsius. ' +
          data.map(([d, h, l]) => `${day(d)} from ${l} to ${h}`).join(', ') +
          '.',
        halo(wheat) +
          rect(24, 14, 312, 152) +
          repeat(3, (i) => path(`M42 ${48 + i * 37}H318`, rule, 1, 'none', '3 5')) +
          rows(data, ([d, h, l], i) => {
            const x = 86 + i * 94;
            return (
              rect(x - 7, top(h), 14, top(l) - top(h), sage, 7) +
              dot(x, top(h), 7, gold) +
              dot(x, top(l), 7, blue) +
              text(x, top(h) - 12, Number(h).toFixed(1) + '°', 15, rust) +
              text(x + 16, top(l) + 4, Number(l).toFixed(1) + '°', 12, blue, 'start') +
              text(x, 151, day(d), 13)
            );
          }) +
          text(311, 33, '°C', 12, muted),
      );
    }
    case 'duckdb-bls-survey-search':
      return scene(
        `The BLS search for employment cost has two matches, ${result[0][2]}.`,
        halo() +
          path(
            'M174 90H200Q211 90 211 79V61Q211 50 222 50H271M200 90Q211 90 211 101V119Q211 130 222 130H271',
            green,
            3,
          ) +
          rect(6, 64, 179, 52, paper, 26) +
          search(28, 88) +
          text(111, 95, result[0][0], 14) +
          rows(
            first,
            ([code], i) =>
              rect(249, 24 + i * 80, 85, 52, i ? wheat : green, 12) +
              text(291, 58 + i * 80, code, 23, i ? ink : paper),
          ),
      );
    case 'duckdb-yahoo-finance-history': {
      const x = [52, 232, 301];
      const prices = data.map(([, price]) => Number(price));
      const peak = Math.max(...prices);
      const y = prices.map((price) => 43 + ((peak - price) * 68) / (peak - Math.min(...prices) || 1));
      return scene(
        'AAPL closing prices across the weekend. ' + data.map(([d, p]) => day(d) + ' ' + dollars(p)).join(', ') + '.',
        rect(12, 13, 336, 154) +
          rect(93, 14, 99, 152, wheat, 0) +
          text(142, 42, 'WEEKEND', 11, muted) +
          path(`M52 ${y[0]}L232 ${y[1]}`, green, 3, 'none', '5 6') +
          path(`M232 ${y[1]}L301 ${y[2]}`, green, 3) +
          rows(
            data,
            ([d, p], i) =>
              dot(x[i], y[i], 6, green) +
              dot(x[i], y[i], 2.5, paper) +
              text(x[i], y[i] - 13, dollars(p), 13) +
              text(x[i], 151, day(d), 13, muted),
          ) +
          text(142, 150, 'Sat   Sun', 12, muted),
      );
    }
    case 'duckdb-portfolio-quotes':
      return scene(
        'The example portfolio has prices for AAPL and MSFT. The GOOG quote is missing.',
        halo(wheat) +
          rows(result, ([symbol, shares, price, value], i) => {
            const x = 10 + 115 * i,
              dark = price == null,
              y = dark ? 12 : 30;
            return (
              rect(x, y, 108, 133, dark ? green : paper, 12) +
              text(x + 54, y + 28, symbol, 17, dark ? paper : ink) +
              text(x + 54, y + 50, shares + ' × ' + (dark ? '?' : dollars(price)), 11.5, dark ? paper : muted) +
              path(`M${x + 11} ${y + 65}h86`, dark ? sage : rule, 1, 'none', '3 4') +
              text(x + 54, y + 101, dark ? 'Missing' : dollars(value), 16, dark ? gold : green)
            );
          }),
      );
    case 'duckdb-treasury-debt-changes':
      return scene(
        'Daily changes in Treasury debt. The first date has no previous balance. The next two changes are in billions of dollars.',
        rect(18, 12, 324, 156) +
          text(180, 35, 'Daily change in US debt', 15) +
          path('M38 125H322', rule) +
          rows(result, ([date, , diff], i) => {
            const x = 80 + i * 100,
              billions = Number(diff) / 1e9,
              height = billions * 5;
            return (
              (diff === null
                ? chip(x, 97, 77, 'No prior', wheat, ink)
                : rect(x - 24, 125 - height, 48, height, green, 3) +
                  text(x, 115 - height, '+$' + billions.toFixed(2) + 'B', 13, green)) + text(x, 148, day(date), 13)
            );
          }),
      );
    case 'duckdb-trading-session-gaps': {
      const gaps = result.slice(0, 2).reverse();
      const startDay = new Date(String(gaps[0][0]));
      return scene(
        'The next session after November 25 is two days away. After November 27 it is three days away.',
        halo() +
          rect(11, 37, 338, 114) +
          rows(gaps, ([, , n], i) => {
            const start = 43 + i * 110,
              w = Number(n) * 55;
            return (
              path(`M${start} 97v-20q0-19 19-19h${w - 38}q19 0 19 19v20`, i ? green : rust, 2.5) +
              chip(start + w / 2, 49, 78, n + ' days', i ? green : wheat, i ? paper : ink)
            );
          }) +
          repeat(6, (i) => {
            const date = new Date(startDay);
            date.setUTCDate(date.getUTCDate() + i);
            const open = data.some((row) => row[0] === date.toISOString().slice(0, 10));
            return (
              dot(43 + i * 55, 103, 18, open ? green : wheat) +
              text(43 + i * 55, 108, date.getUTCDate(), 14, open ? paper : muted)
            );
          }) +
          text(180, 141, startDay.toLocaleDateString('en-US', { month: 'long', timeZone: 'UTC' }), 12, muted),
      );
    }
    case 'duckdb-weekend-reminders':
      return scene(
        'The Saturday, Sunday and Monday reminders all arrive on Monday.',
        halo(wheat) +
          repeat(4, (i) => {
            const x = 18 + i * 83;
            return (
              rect(x, 14, 74, 67) +
              rect(x, 14, 74, 24, i === 1 || i === 2 ? rust : green, 6) +
              text(x + 37, 31, ['Fri', 'Sat', 'Sun', 'Mon'][i], 13, paper) +
              text(x + 37, 67, day(data[i][0]), 15)
            );
          }) +
          path('M55 82V120M138 82V93Q138 104 149 104H292Q304 104 304 116V124M221 82V104M304 82V124') +
          rows(result, ([, n], i) =>
            chip(
              i ? 283 : 74,
              137,
              132,
              n + (n === 1 ? ' reminder' : ' reminders'),
              i ? green : paper,
              i ? paper : ink,
            ),
          ),
      );
    case 'duckdb-ga4-search-console-daily': {
      const x = (i: number) => 75 + 107 * i,
        y = (v: Cell) => 143 - Number(v) * 4.6;
      return scene(
        'Clicks and sessions by date. GA4 has no row for October 2, so the sessions line breaks there.',
        rect(17, 9, 326, 162) +
          dot(78, 29, 5, green) +
          text(91, 34, 'Clicks', 13, ink, 'start') +
          dot(214, 29, 5, rust) +
          text(227, 34, 'Sessions', 13, ink, 'start') +
          path(result.map(([, v], i) => (i ? 'L' : 'M') + x(i) + ' ' + y(v)).join(' '), green, 3) +
          rows(
            result,
            ([date, c, s], i) =>
              dot(x(i), y(c), 5, green) +
              text(x(i) - 11, y(c) + (i ? 15 : 4), c, 13, green, 'end') +
              (s == null
                ? chip(x(i), 123, 74, 'No row', wheat, ink)
                : dot(x(i), y(s), 5, rust) + text(x(i) + 12, y(s) + (i ? 4 : 13), s, 13, rust, 'start')) +
              text(x(i), 157, day(date), 12, muted),
          ),
      );
    }
    case 'duckdb-ga4-landing-engagement':
      return scene(
        result.map(([page, , pct]) => page + ' has an engagement rate of ' + pct + '%.').join(' '),
        halo() +
          rows(result, ([name, , pct], i) => {
            const x = 99 + i * 162;
            return (
              rect(x - 73, 17, 146, 146) +
              dot(x, 76, 38, rule) +
              `<circle cx="${x}" cy="76" r="32" stroke="${i ? green : rust}" fill="none" stroke-width="12" stroke-dasharray="${Number(pct) * Math.PI * 0.64} 202" transform="rotate(-90 ${x} 76)"/>` +
              dot(x, 76, 26, paper) +
              text(x, 82, pct + '%', 17) +
              text(x, 144, name, 16)
            );
          }),
      );
    case 'duckdb-search-console-ctr':
      return scene(
        `One click from ${result[0][1]} impressions gives a click-through rate of ${result[0][2]}%.`,
        halo(wheat) +
          rect(9, 18, 342, 144) +
          repeat(Number(result[0][1]), (i) =>
            dot(28 + (i % 25) * 7.2, 48 + Math.floor(i / 25) * 7.2, i ? 2.5 : 4.5, i ? '#c6ceac' : rust),
          ) +
          text(115, 141, result[0][1] + ' impressions', 13) +
          rect(222, 30, 118, 120, green) +
          text(281, 66, data[0][1] + ' click', 15, paper) +
          text(281, 101, result[0][2] + '%', 29, gold) +
          text(281, 127, 'CTR', 13, paper),
      );
    case 'duckdb-buoy-grid': {
      const x = (lon: Cell) => 26 + (Number(lon) + 75) * 154,
        y = (lat: Cell) => 144 - (Number(lat) - 40) * 111;
      return scene(
        'Eight weather buoys plotted by longitude and latitude. Each one-degree cell contains four stations.',
        rect(26, 33, 154, 111, sage, 0) +
          rect(180, 33, 154, 111, paper, 0) +
          repeat(2, (i) => path(`M26 ${70 + i * 37}H334`, rule, 1, 'none', '4 5')) +
          path('M180 26V149', muted, 1.5, 'none', '3 4') +
          rows(
            data,
            ([, lat, lon]) =>
              dot(x(lon), y(lat), 4.5, paper) + dot(x(lon), y(lat), 3, Number(lon) < -74 ? green : rust),
          ) +
          rows(result, ([, , count], i) => chip(101 + 154 * i, 25, 92, count + ' buoys', i ? rust : green)) +
          repeat(3, (i) => text(26 + 154 * i, 164, 75 - i + '°W', 12, muted)),
      );
    }
    case 'duckdb-tide-station-map': {
      const x = (lon: Cell) => 26 + (Number(lon) + 74.05) * 4400,
        edge = x(data[2][2]);
      return scene(
        `Tide station ${data[2][0]} lies on the boundary shared by two map tiles.`,
        rect(26, 18, edge - 26, 143, sage, 0) +
          rect(edge, 18, 334 - edge, 143, wheat, 0) +
          text(88, 41, 'West', 14, green) +
          text(269, 41, 'East', 14, rust) +
          path(`M${edge} 12V165`, muted, 2, 'none', '5 5') +
          rows(data, ([, lat, lon], i) => {
            const cx = x(lon),
              cy = 143 - (Number(lat) - 40.5) * 349;
            return (i === 2 ? dot(cx, cy, 11, paper) : '') + dot(cx, cy, i === 2 ? 7 : 4.5, i === 2 ? rust : blue);
          }) +
          path(`M${edge} 98v23`, rust) +
          chip(edge, 138, 104, data[2][0], rust),
      );
    }
    case 'duckdb-daily-earthquakes':
      // The feed in the lesson contains place descriptions, not precise coordinates.
      return scene(
        result.map(([date, mag, place]) => `${day(date)} had a peak magnitude of ${mag}, ${place}.`).join(' '),
        halo() +
          rows(result, ([d, mag, place], i) => {
            const x = 99 + i * 162,
              r = Number(mag) * 8;
            return (
              rect(x - 75, 14, 150, 152) +
              text(x, 36, day(d), 13, muted) +
              repeat(3, (j) => dot(x, 90, r - j * 10, j === 2 ? (i ? green : rust) : j ? wheat : sage)) +
              text(x, 95, mag, 16, paper) +
              text(x, 154, String(place).split(' of ').pop()!.split(',')[0], 13)
            );
          }),
      );
    case 'duckdb-country-code-check': {
      const [site, expected, inferred] = first[0];
      return scene(
        `${site} has stored country code ${expected}, but its coordinates resolve to ${inferred}.`,
        path('M25 41l97-17 112 17 97-17v114l-97 18-112-18-97 18Z', paper, 2, paper) +
          path('M122 24l112 17v115l-112-18Z', sage, 1, sage) +
          path('M25 117L85 81 152 109 243 74 332 90M52 40l33 41-12 65M274 36l-31 38 31 74', rule, 2) +
          path('M180 105C174 94 152 74 152 56a28 28 0 1 1 56 0c0 18-22 38-28 49Z', green, 2, green) +
          dot(180, 56, 11, paper) +
          text(180, 128, site, 15) +
          chip(76, 74, 58, expected, wheat, ink) +
          arrow(97, 104, 46, muted) +
          chip(282, 74, 58, inferred) +
          text(76, 55, 'Stored', 12) +
          text(282, 55, 'Located', 12),
      );
    }
    case 'duckdb-metro-nursing-wages': {
      const markets = [data[1], data[0], data[7]];
      return scene(
        'Annual median nursing pay in three New York metro areas compared with a $90,000 threshold.',
        rect(5, 13, 350, 154) +
          text(186, 35, '$90k', 13, rust) +
          path('M186 42V151', rust, 1.5, 'none', '3 4') +
          rows(markets, ([, name, pay], i) => {
            const y = 61 + i * 38,
              x = 186 + (Number(pay) - 90000) / 200;
            return (
              text(17, y + 5, String(name).split(/[,-]/)[0], 13, ink, 'start') +
              path(`M133 ${y}H266`, rule, 1.5) +
              dot(x, y, 7, x > 186 ? green : rust) +
              text(343, y + 5, dollars(pay), 14, ink, 'end')
            );
          }),
      );
    }
    case 'duckdb-f1-points-gap':
      return scene(
        'Formula 1 points for the three leaders. The second driver trails the leader by ' + result[1][2] + ' points.',
        rect(16, 12, 328, 156, pine, 13) +
          repeat(16, (i) =>
            rect(33 + (i % 8) * 9, 26 + Math.floor(i / 8) * 9, 9, 9, (i + Math.floor(i / 8)) % 2 ? paper : green, 0),
          ) +
          text(322, 41, 'Championship points', 14, paper, 'end') +
          rows(result.slice(0, 3), ([name, p], i) => {
            const y = 68 + i * 36;
            return (
              text(34, y + 5, String(name).split(' ').pop()!, 13, paper, 'start') +
              rect(138, y - 8, (134 * Number(p)) / Number(result[0][1]), 16, i ? paper : gold, 3) +
              text(321, y + 5, p, 15, i ? paper : gold, 'end')
            );
          }),
      );
    case 'duckdb-mlb-win-percentage': {
      const clubs: Record<string, string> = {
        'Tampa Bay Rays': 'TB',
        'New York Yankees': 'NYY',
        'Boston Red Sox': 'BOS',
        'Baltimore Orioles': 'BAL',
        'Toronto Blue Jays': 'TOR',
      };
      return scene(
        'American League East winning percentages, led by Tampa Bay at ' + result[0][2] + '.',
        halo(wheat) +
          dot(86, 90, 62, paper) +
          path('M52 39Q100 90 52 141M120 39Q72 90 120 141', rust, 1.5) +
          repeat(9, (i) => {
            const y = 48 + i * 10.5,
              x = 76 - (90 - y) ** 2 / 112;
            return path(`M${x - 4} ${y - 2}l8 4M${168 - x} ${y + 2}l8-4`, rust, 2);
          }) +
          rect(164, 13, 176, 154, green) +
          rows(
            result,
            ([team, , rate], i) =>
              text(182, 42 + i * 26, clubs[String(team)], 14, paper, 'start') +
              text(318, 42 + i * 26, Number(rate).toFixed(3), 16, i ? paper : gold, 'end'),
          ),
      );
    }
    case 'duckdb-nhl-close-games':
      return scene(
        'The Florida and Chicago game finished 3 to 2. Both other games ended with a three-goal margin.',
        rect(9, 14, 342, 152, paper, 52) +
          path('M180 15V165', rule, 2) +
          dot(180, 90, 32, sage) +
          dot(180, 90, 29, paper) +
          rows(data, ([home, h, away, a], i) => {
            const y = 50 + i * 41;
            return (
              (i === 0 ? rect(39, y - 17, 282, 34, green, 17) : '') +
              text(90, y + 5, home, 15, i ? ink : paper) +
              text(270, y + 5, away, 15, i ? ink : paper) +
              text(180, y + 7, h + '  –  ' + a, 20, i ? green : paper)
            );
          }),
      );
    case 'duckdb-browser-share':
      return scene(
        'Chrome makes up half of classified requests and a third of all requests.',
        halo(wheat) +
          repeat(2, (i) => {
            const y = 23 + i * 76;
            return (
              rect(13, y, 334, 61) +
              text(27, y + 24, i ? 'All requests' : 'Classified', 13, ink, 'start') +
              text(27, y + 44, 'Chrome', 12, muted, 'start') +
              repeat(
                2 + i,
                (j) =>
                  dot(137 + j * 52, y + 30, 19, j === 0 ? green : j === 1 ? wheat : sage) +
                  text(137 + j * 52, y + 35, ['C', 'curl', '?'][j], j === 1 ? 11 : 15, j === 0 ? paper : ink),
              ) +
              text(327, y + 37, (i ? result[0][2] : first[0][1]) + '%', 18, green, 'end')
            );
          }),
      );
    case 'duckdb-color-contrast':
      return scene(
        'Text contrast on white. Only the darkest of these three grays reaches a ratio of 4.5 to 1.',
        halo() +
          rows(data, ([fg, , v], i) => {
            const x = 68 + i * 112;
            // Only accept hex swatches, never arbitrary SVG paint-server values.
            const color = /^#[a-f0-9]{6}$/i.test(String(fg)) ? String(fg) : ink;
            return (
              rect(x - 51, 24, 102, 130, '#fff') +
              text(x, 85, 'Aa', 42, color) +
              text(x, 114, Number(v).toFixed(2) + ':1', 15) +
              tick(x, 140, Number(v) >= 4.5)
            );
          }),
      );
    case 'duckdb-airbyte-registry-coverage': {
      const labels = result.filter(([name]) => String(name).toLowerCase() === 'elv2');
      return scene(
        'Two license spellings, ELv2 and Elv2, split the connector counts into separate groups.',
        halo(wheat) +
          rows(labels, ([name, n], i) => {
            const x = 24 + i * 165;
            return (
              rect(x, 32, 148, 118) +
              text(x + 74, 65, name, 23, i ? rust : green) +
              path(`M${x + 17} 79h114`, rule, 1.5) +
              text(x + 74, 112, n, 26) +
              text(x + 74, 133, 'connectors', 12, muted)
            );
          }) +
          chip(180, 31, 50, 'Aa', green),
      );
    }
    case 'duckdb-cloudflare-d1-schema':
      return scene(
        'Orders is a table, customers is a view, and items is missing from the D1 catalog.',
        halo() +
          path('M64 45V133M63 91H134M64 52q0-16 16-16h54M64 126q0 16 16 16h54', green, 2.5) +
          rect(15, 61, 96, 58, green) +
          text(63, 96, 'D1', 22, paper) +
          rows([data[0], ...result], ([name, kind], i) => {
            const y = 36 + i * 53;
            return (
              rect(127, y - 21, 219, 42) +
              text(141, y + 5, name, 14, ink, 'start') +
              chip(292, y, 90, kind, [green, sage, wheat][i], i ? ink : paper)
            );
          }),
      );
    case 'duckdb-dlt-incremental-audit':
      return scene(
        'Four dlt resources checked for a primary key and an incremental cursor. Only orders has both.',
        halo(wheat) +
          rect(27, 10, 306, 160) +
          text(55, 34, 'Resource', 13, muted, 'start') +
          text(195, 34, 'Key', 13, muted) +
          text(279, 34, 'Cursor', 13, muted) +
          path('M42 44H318', rule, 1.5) +
          rows(data, ([name, key, cursor], i) => {
            const y = 62 + i * 29;
            return text(55, y + 5, name, 14, ink, 'start') + tick(195, y, !!key) + tick(279, y, !!cursor);
          }),
      );
    case 'duckdb-github-issue-triage':
      return scene(
        `The two open DuckDB issues with the most thumbs-up reactions have ${data[0][2]} and ${data[1][2]} votes.`,
        halo() +
          path('M61 47V135', green, 3) +
          rows(data.slice(0, 3), ([id, , votes], i) => {
            const y = 46 + i * 44;
            return (
              dot(61, y, 10, green) +
              dot(61, y, 5, paper) +
              rect(84, y - 18, 237, 36, i === 0 ? green : paper) +
              text(100, y + 5, '#' + id, 14, i ? ink : paper, 'start') +
              chip(271, y, 83, '+1  ×  ' + votes, i ? sage : gold, ink)
            );
          }),
      );
    case 'duckdb-grafana-dashboard-folders':
      return scene(
        'Two dashboards need a folder review. Ops has two dashboards and Sales has one.',
        halo() +
          rows(result, ([name, n], i) => {
            const x = 12 + i * 115,
              y = i ? 56 : 32,
              bg = i ? green : gold;
            return (
              path(`M${x} ${y + 12}v-9q0-5 6-5h31l11 11h49q7 0 7 6v62h-104z`, i ? pine : rust, 1, i ? pine : rust) +
              rect(x + 7, y + 13, 90, 53) +
              rect(x, y + 24, 104, 62, bg, 7) +
              text(x + 52, y + 64, n, 27, i ? paper : ink) +
              text(x + 52, y + 105, i ? name : 'Review', 14)
            );
          }),
      );
    case 'duckdb-hacker-news-discussions':
      return scene(
        'Two Ask HN discussions compared by comments per 100 points. The thread about current work leads the optimism thread.',
        halo(wheat) +
          rows(result.slice(0, 2), ([title, rate], i) => {
            const x = 11 + i * 174,
              y = i ? 46 : 17,
              bg = i ? paper : green;
            return (
              path(`M${x + 29} ${y + 81}v25l26-25Z`, bg, 1, bg) +
              rect(x, y, 164, 86, bg, 17) +
              text(
                x + 82,
                y + 29,
                String(title).includes('working on') ? 'Current work' : 'Optimism',
                14,
                i ? muted : paper,
              ) +
              text(x + 82, y + 65, Number(rate).toFixed(1), 27, i ? green : gold)
            );
          }) +
          text(180, 166, 'Comments per 100 points', 13),
      );
    case 'duckdb-rss-deduplication':
      return scene(
        'Two RSS items link to the same URL. Keeping the first position leaves one article.',
        halo(wheat) +
          rows(data, ([, title, url], i) => {
            const y = 19 + i * 80;
            return (
              rect(13, y, 137, 62) +
              text(29, y + 26, title, 16, ink, 'start') +
              text(29, y + 46, String(url).replace('https://', ''), 12, muted, 'start') +
              path(`M150 ${y + 31}h18q13 0 13 ${i ? -13 : 13}V90`)
            );
          }) +
          arrow(181, 90, 30) +
          rect(222, 36, 116, 108, green) +
          dot(254, 86, 4, gold) +
          path('M251 65a24 24 0 0 1 24 24M251 50a39 39 0 0 1 39 39', gold, 5) +
          text(280, 119, result[0][1], 18, paper),
      );
    case 'duckdb-wikipedia-title-match':
      return scene(
        'Wikipedia returns an exact title match for apache arrow, but none for arrow format.',
        halo() +
          rect(29, 16, 302, 148) +
          search(57, 42) +
          text(84, 48, data[0][0], 17, ink, 'start') +
          path('M46 67H314', rule, 1.5) +
          rows(result, ([term, match], i) => {
            const y = 93 + i * 42;
            return (
              text(51, y + 5, term, 15, ink, 'start') +
              chip(260, y, 103, match ? 'Exact' : 'No match', match ? green : wheat, match ? paper : ink)
            );
          }),
      );
    case 'duckdb-token-budget':
      return scene(
        'The limit is 256 tokens. The second passage exceeds it by one token, and the fourth has no measurement.',
        rect(10, 12, 340, 155) +
          text(241, 34, '256 limit', 12, rust) +
          rows(data, ([id, n], i) => {
            const y = 56 + i * 30;
            return (
              text(25, y + 5, '#' + id, 13, muted, 'start') +
              (n === null
                ? path(`M65 ${y}H232`, rule, 2, 'none', '4 5')
                : rect(65, y - 7, (Number(n) * 176) / 256, 14, Number(n) > 256 ? rust : green, 5)) +
              text(326, y + 5, n ?? 'Unknown', 13, n && Number(n) > 256 ? rust : ink, 'end')
            );
          }) +
          path('M241 40V155', rust, 1.5, 'none', '3 3'),
      );
    case 'duckdb-workers-ai-tokens':
      return scene(
        'The short prompt has two token measurements. The long prompt has one measurement and one missing count.',
        halo() +
          rows(result, ([prompt, , , avg], i) => {
            const y = 23 + i * 75,
              runs = data.filter((row) => row[0] === prompt);
            return (
              rect(11, y, 338, 60) +
              text(28, y + 35, prompt, 14, ink, 'start') +
              rows(runs, ([, n], j) => chip(119 + j * 60, y + 30, 53, n ?? '?', n ? sage : wheat, ink)) +
              arrow(220, y + 30, 24) +
              text(294, y + 27, avg, 19, green) +
              text(294, y + 44, 'mean', 12, muted)
            );
          }),
      );
    default:
      throw new Error('Missing Orchard illustration for ' + demo.slug);
  }
}
