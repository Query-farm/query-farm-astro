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
  repeat,
  day,
  dollars,
  rows,
  scene,
  halo,
  type TutorialArt,
} from './art-shapes';
import type { TutorialFixture } from '../../data/tutorial-fixtures';

function line(values: number[], x: number, step: number, color: string, dash = 'none') {
  const points = values.map((y, i) => (i ? 'L' : 'M') + (x + i * step) + ' ' + y).join(' ');
  return path(points, color, 2.5, 'none', dash) + values.map((y, i) => dot(x + i * step, y, 4, color)).join('');
}

const month = (m: number) =>
  new Date(Date.UTC(2025, m - 1, 1)).toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' });
const sign = (n: number) => (n > 0 ? '+' : '') + n;

export function marketsArt(demo: TutorialFixture): TutorialArt | undefined {
  const input = demo.sampleTables?.[0]?.rows;
  const first = demo.examples[0]?.expectedRows;
  const second = demo.examples[1]?.expectedRows;
  const result = demo.examples[2]?.expectedRows;
  if (!input || !first || !second || !result) return undefined;
  switch (demo.slug) {
    case 'duckdb-stock-moving-average': {
      const all = [...first.slice(0, 4), ...result];
      const prices = all.map((row) => Number(row[1]));
      const max = Math.max(...prices),
        min = Math.min(...prices);
      const priceY = (p: number) => 48 + ((max - p) * 77) / (max - min || 1);
      return scene(
        `Microsoft closes with the first five-session moving average of ${dollars(result[0][2])} on ${day(result[0][0])}.`,
        rect(12, 10, 336, 160) +
          dot(59, 29, 5, green) +
          text(71, 34, 'MSFT close', 13, ink, 'start') +
          dot(193, 29, 5, rust) +
          text(205, 34, '5-day mean', 13, ink, 'start') +
          rect(24, 43, 143, 91, wheat, 6) +
          line(prices.map(priceY), 36, 32, green) +
          line(
            result.map((row) => priceY(Number(row[2]))),
            164,
            32,
            rust,
            '6 4',
          ) +
          rows([all[0], result[0], all[9]], ([d], i) => text([48, 164, 312][i], 155, day(d), 12, muted)),
      );
    }
    case 'duckdb-weekly-ohlc': {
      const high = Math.max(...result.map((row) => Number(row[2])));
      const low = Math.min(...result.map((row) => Number(row[3])));
      const y = (v: unknown) => 46 + (86 * (high - Number(v))) / (high - low || 1);
      return scene(
        'NVIDIA weekly candles. ' +
          result.map(([d, , hi, lo]) => day(d) + ' ranges from ' + dollars(lo) + ' to ' + dollars(hi)).join('. ') +
          '.',
        halo() +
          rows(result, ([d, open, hi, lo, close], i) => {
            const x = 94 + 172 * i;
            return (
              rect(x - 79, 11, 158, 158) +
              text(x, 30, day(d), 13, muted) +
              path(`M${x} ${y(hi)}V${y(lo)}`, ink, 2.5) +
              rect(
                x - 15,
                Math.min(y(open), y(close)),
                30,
                Math.abs(y(open) - y(close)),
                Number(open) > Number(close) ? rust : green,
                3,
              ) +
              text(x + 18, y(hi) + 5, dollars(hi), 12, ink, 'start') +
              text(x - 8, y(lo) + 6, dollars(lo), 12, ink, 'end') +
              text(x, 159, first[i][3] + ' sessions', 12, muted)
            );
          }),
      );
    }
    case 'duckdb-stock-drawdown': {
      const [peakDate, lowDate, peak, low, pct] = result[0];
      const y = (v: number) => 47 + (86 * (Number(peak) - v)) / (Number(peak) - Number(low) || 1);
      return scene(
        `Apple fell ${Math.abs(Number(pct))}% from ${dollars(peak)} on ${day(peakDate)} to ${dollars(low)} on ${day(lowDate)}.`,
        rect(9, 9, 342, 162) +
          path('M76 47H300V133H240', muted, 1.5, 'none', '4 5') +
          line(
            input.map((row) => y(Number(row[1]))),
            35,
            41,
            green,
          ) +
          dot(76, 47, 6, green) +
          dot(240, 133, 6, rust) +
          text(76, 33, day(peakDate) + ' · ' + dollars(peak), 12, pine) +
          text(240, 158, day(lowDate) + ' · ' + dollars(low), 12, rust) +
          chip(211, 72, 93, pct + '%', rust),
      );
    }
    case 'duckdb-unusual-trading-volume': {
      const span = second.slice(0, 5);
      const peak = Math.max(...span.map((row) => Number(row[1]) / Number(row[2])));
      return scene(
        `NVIDIA volume was ${result.map(([d, , ratio]) => ratio + ' times the previous five-session mean on ' + day(d)).join(' and ')}.`,
        rect(10, 11, 340, 158) +
          text(180, 34, 'Volume vs. previous 5 sessions', 14) +
          rows(span, ([d, shares, mean], i) => {
            const x = 52 + i * 64,
              ratio = Number(shares) / Number(mean),
              h = (71 * ratio) / peak;
            return (
              rect(x - 16, 135 - h, 32, h, ratio >= 1.5 ? green : wheat, 5) +
              text(x, 127 - h, ratio.toFixed(2) + '×', 13, ratio >= 1.5 ? green : muted) +
              text(x, 154, day(d), 12)
            );
          }),
      );
    }
    case 'duckdb-monthly-stock-returns': {
      const max = Math.max(...second.map((row) => Math.abs(Number(row[3]))));
      return scene(
        'Monthly price returns for SPY in 2025. ' +
          second.map(([, , , pct], i) => month(i + 1) + ' ' + pct + '%').join(', ') +
          '.',
        rect(10, 9, 340, 162) +
          path('M22 82H338', muted, 1) +
          rows(second, ([, , , n], i) => {
            const x = 47 + 53 * i,
              h = (43 * Number(n)) / (max || 1),
              color = h > 0 ? green : rust;
            return (
              rect(x - 14, Math.min(82, 82 - h), 28, Math.abs(h), color, 3) +
              text(x, 82 - h + (h > 0 ? -9 : 16), n + '%', 12, color) +
              text(x, 158, month(i + 1), 13)
            );
          }),
      );
    }
    case 'duckdb-compare-stock-performance': {
      const end = result[result.length - 1];
      const y = (n: number) => 33 + (100 - n) * 20;
      return scene(
        `Starting from 100 on ${day(result[0][0])}, Apple finished at ${end[1]} and Microsoft at ${end[2]} on ${day(end[0])}.`,
        rect(8, 9, 344, 162) +
          path('M44 33H270', rule, 1.5, 'none', '4 5') +
          text(36, 37, 100, 12, muted) +
          line(
            result.map((row) => y(Number(row[1]))),
            58,
            34,
            green,
          ) +
          line(
            result.map((row) => y(Number(row[2]))),
            58,
            34,
            rust,
            '4 4',
          ) +
          rows(
            [
              ['MSFT', end[2]],
              ['AAPL', end[1]],
            ],
            ([name, n], i) =>
              text(305, y(Number(n)), name, 13, i ? green : rust) + text(305, y(Number(n)) + 17, n, 13),
          ) +
          text(54, 155, day(result[0][0]), 12, muted) +
          text(263, 155, day(end[0]), 12, muted),
      );
    }
    case 'duckdb-nyse-early-close': {
      const clocks = [input.find((row) => !row[3])!, input.find((row) => row[3])!];
      return scene(
        'New York closing times. A regular NYSE session ends at 16:00. The November 28 session ended at 13:00.',
        halo(wheat) +
          rows(clocks, ([, , close], i) => {
            const x = 98 + i * 164,
              angle = (Number(String(close).slice(0, 2)) * Math.PI) / 6;
            return (
              dot(x, 82, 65, paper) +
              dot(x, 82, 53, i ? wheat : sage) +
              repeat(12, (j) =>
                dot(x + 45 * Math.sin((j * Math.PI) / 6), 82 - 45 * Math.cos((j * Math.PI) / 6), 2.3, muted),
              ) +
              path(`M${x} 48V82L${x + 26 * Math.sin(angle)} ${82 - 26 * Math.cos(angle)}`, pine, 4) +
              dot(x, 82, 5, rust) +
              chip(x, 140, 134, (i ? 'Early' : 'Regular') + ' · ' + String(close).slice(0, 5), i ? rust : green)
            );
          }),
      );
    }
    case 'duckdb-stock-market-holidays': {
      return scene(
        'The two weekday closures on the NYSE schedule are ' + second.map(([d]) => day(d)).join(' and ') + '.',
        rect(12, 20, 336, 140) +
          repeat(5, (i) => text(53 + i * 64, 46, ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'][i], 12, muted)) +
          rows(
            result.filter((row) => row[1] !== 'weekend'),
            ([d, status], i) => {
              const x = 53 + (i % 5) * 64,
                y = 73 + Math.floor(i / 5) * 41;
              return (
                rect(x - 28, y - 16, 56, 33, status === 'closed weekday' ? rust : sage, 6) +
                text(x, y + 5, day(d), 12, status === 'closed weekday' ? paper : pine)
              );
            },
          ) +
          text(180, 150, 'NYSE weekday closures', 13, rust),
      );
    }
    case 'duckdb-cpi-inflation': {
      return scene(
        'US inflation over twelve months. October 2025 has no comparison. December was ' + result[11][1] + '%.',
        rect(10, 10, 340, 160) +
          text(180, 34, 'US CPI · annual change', 15) +
          rows(result.slice(-4), ([, n], i) => {
            const x = 64 + i * 78,
              h = Number(n) * 21;
            return (
              (n === null
                ? chip(x, 104, 73, 'No data', wheat, ink)
                : rect(x - 21, 132 - h, 42, h, green, 6) + text(x, 124 - h, n + '%', 14, green)) +
              text(x, 152, month(i + 9), 13)
            );
          }),
      );
    }
    case 'duckdb-unemployment-rate':
      return scene(
        'The missing US unemployment reading in October leaves a gap between September and November. December fell by 0.1 percentage points.',
        halo() +
          path('M45 90H315', rule, 3, 'none', '5 6') +
          rows(result, ([m, n], i) => {
            const x = 54 + 84 * i;
            return (
              text(x, 40, month(Number(m)), 14) +
              dot(x, 90, 36, n === null ? wheat : green) +
              text(x, 96, n === null ? '?' : n + '%', 18, n === null ? rust : paper)
            );
          }) +
          text(180, 154, 'US unemployment · 2025', 14, muted),
      );
    case 'duckdb-etf-holdings': {
      const [sector, fund, subset] = result[0];
      return scene(
        `The selected ${sector} holdings represent ${fund}% of IVV and ${subset}% of its ten largest positions by weight.`,
        rect(12, 12, 336, 156) +
          text(180, 38, sector, 15) +
          rows(
            [
              ['Of IVV', fund],
              ['Of top ten', subset],
            ],
            ([name, pct], i) => {
              const y = 69 + i * 54;
              return (
                text(35, y, name, 14, ink, 'start') +
                text(325, y, pct + '%', 15, i ? blue : green, 'end') +
                rect(35, y + 10, 290, 14, sage, 5) +
                rect(35, y + 10, Number(pct) * 2.9, 14, i ? blue : green, 5)
              );
            },
          ),
      );
    }
    case 'duckdb-treasury-interest-rates':
      return scene(
        'Average Treasury interest rate changes in basis points, January to April 2025. ' +
          result.map(([name, , , diff]) => name + ' ' + sign(Number(diff))).join(', ') +
          '.',
        rect(13, 10, 334, 160, pine) +
          text(180, 37, 'Change in basis points', 15, paper) +
          path('M194 50V153', sage, 1.5) +
          rows(result, ([name, , , n], i) => {
            const y = 67 + i * 35,
              w = Number(n) * 7.6;
            return (
              text(34, y + 5, String(name).replace('Treasury ', ''), 14, paper, 'start') +
              rect(194 + Math.min(w, 0), y - 8, Math.abs(w), 16, w < 0 ? gold : sage, 3) +
              text(323, y + 5, sign(Number(n)), 15, paper, 'end')
            );
          }),
      );
    case 'duckdb-euro-dollar-exchange-rate':
      return scene(
        'A €100 conversion uses Friday’s ECB rate through the weekend. Monday’s rate converts the same amount to ' +
          dollars(result[3][3]) +
          '.',
        halo(wheat) +
          rect(12, 15, 336, 150) +
          text(53, 40, 'Billed', 13, muted) +
          text(180, 40, 'ECB rate', 13, muted) +
          text(292, 40, '€100', 13, muted) +
          rows(result, ([bill, rate, , usd], i) => {
            const y = 61 + i * 28;
            return (
              text(53, y + 5, day(bill), 13) +
              arrow(95, y, 24, rule) +
              rect(137, y - 11, 86, 22, rate === bill ? green : wheat, 6) +
              text(180, y + 5, day(rate), 13, rate === bill ? paper : ink) +
              arrow(240, y, 22, rule) +
              text(301, y + 5, dollars(usd), 13)
            );
          }),
      );
    default:
      return undefined;
  }
}
