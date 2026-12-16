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
  search,
  rows,
  scene,
  halo,
  type TutorialArt,
} from './art-shapes';
import type { TutorialFixture, TutorialCell as Cell } from '../../data/tutorial-fixtures';

const hour = (stamp: Cell) => String(stamp).slice(11, 16);
const pin = (x: number, y: number, color = rust) =>
  path(`M${x} ${y} q-13-14-13-22a13 13 0 1 1 26 0q0 8-13 22Z`, color, 1, color) + dot(x, y - 22, 5, paper);

export function weatherArt(demo: TutorialFixture): TutorialArt | undefined {
  const data = demo.sampleTables?.[0]?.rows;
  const first = demo.examples[0]?.expectedRows;
  const next = demo.examples[1]?.expectedRows;
  const result = demo.examples[2]?.expectedRows;
  if (!data || !first || !next || !result) return;
  switch (demo.slug) {
    case 'duckdb-historical-weather-monthly': {
      const max = Math.max(...data.map((r) => Number(r[2])));
      return scene(
        `Average daily highs in Paris rise from ${data[0][2]}°C in January to ${data[5][2]}°C in June.`,
        rect(10, 11, 340, 158) +
          dot(304, 30, 10, gold) +
          text(32, 35, 'Paris · daily highs (°C)', 14, muted, 'start') +
          rows(data, ([month, , temp], i) => {
            const x = 52 + i * 51,
              h = (Number(temp) * 65) / max;
            return (
              rect(x - 13, 130 - h, 26, h, i < 3 ? blue : green, 4) +
              text(x, 122 - h, Number(temp).toFixed(1), 13, ink) +
              text(x, 151, day(month).split(' ')[0], 12, muted)
            );
          }) +
          path('M25 131H335', rule, 1.5),
      );
    }
    case 'duckdb-rainfall-streaks': {
      const count = Number(first[0][0]);
      const start = Date.parse(String(data[0][0]));
      const streaks = result.map(([from, to]) => [
        (Date.parse(String(from)) - start) / 86400000,
        (Date.parse(String(to)) - start) / 86400000,
      ]);
      return scene(
        `Seattle recorded ${first[0][2]} wet days in ${count} days. The longest stretch spans ${day(result[0][0])} to ${day(result[0][1])}.`,
        rect(17, 14, 326, 152) +
          path('M48 22Q38 36 38 40a10 10 0 1 0 20 0Q58 35 48 22Z', blue, 1, blue) +
          path('M42 40q1 5 6 5', paper, 1.8) +
          text(70, 42, 'Seattle · November', 15, ink, 'start') +
          chip(280, 36, 96, result[0][2] + ' in a row', blue) +
          repeat(count, (i) => {
            const x = 49 + (i % 7) * 43.5,
              y = 74 + Math.floor(i / 7) * 32;
            const run = streaks.findIndex(([from, to]) => i >= from && i <= to);
            return (
              rect(x - 19, y - 13, 38, 26, run < 0 ? wheat : run === 0 ? blue : green, 6) +
              text(x, y + 5, i + 1, 13, run >= 0 ? paper : ink)
            );
          }),
      );
    }
    case 'duckdb-weather-rolling-average': {
      const points = next.slice(0, 8);
      const baseline = Math.floor(Math.min(...points.map((r) => Number(r[1])))) - 2;
      const scale = 78 / (Math.max(...points.map((r) => Number(r[1]))) - baseline);
      const y = (n: Cell) => 130 - (Number(n) - baseline) * scale;
      const x = (i: number) => 42 + i * 39;
      return scene(
        `The first complete seven-day average ends ${day(points[6][0])} at ${points[6][3]}°C. The next day it reaches ${points[7][3]}°C.`,
        rect(10, 12, 340, 156) +
          rect(25, 47, 268, 87, sage, 6) +
          text(29, 35, 'First seven days', 14, green, 'start') +
          text(329, 35, points[6][3] + '°C mean', 14, rust, 'end') +
          path(points.map(([, high], i) => (i ? 'L' : 'M') + x(i) + ' ' + y(high)).join(' '), green, 2.5) +
          path(`M25 ${y(points[6][3])}H293`, rust, 2, 'none', '5 5') +
          rows(points, ([, high], i) => dot(x(i), y(high), 5, i === 7 ? rust : green)) +
          text(28, 153, day(points[0][0]), 12, muted, 'start') +
          text(x(6), 153, day(points[6][0]), 12, muted) +
          arrow(303, 113, 27, rust),
      );
    }
    case 'duckdb-daylight-hours': {
      const [date, , minutes] = next[0];
      const event = data.find((r) => r[0] === date)!;
      return scene(
        `The shortest Sunday, ${day(date)}, has ${minutes} minutes of daylight between ${hour(event[1])} and ${hour(event[2])} in Stockholm.`,
        rect(12, 12, 336, 156, pine, 15) +
          text(180, 37, 'Stockholm · ' + day(date), 15, paper) +
          path('M47 117Q180 -18 313 117', sage, 1.5, 'none', '4 5') +
          repeat(8, (i) => {
            const a = (i * Math.PI) / 4;
            return path(
              `M${180 + Math.cos(a) * 24} ${79 + Math.sin(a) * 24}l${Math.cos(a) * 7} ${Math.sin(a) * 7}`,
              gold,
              2.5,
            );
          }) +
          dot(180, 79, 18, gold) +
          path('M29 117H331', sage) +
          dot(47, 117, 5, gold) +
          dot(313, 117, 5, gold) +
          text(47, 145, hour(event[1]), 14, paper) +
          text(313, 145, hour(event[2]), 14, paper) +
          text(180, 145, minutes + ' min', 18, gold),
      );
    }
    case 'duckdb-city-geocoding': {
      const [name, state, lat, lon] = result[0];
      return scene(
        `Among ${next[0][0]} candidates, ${name}, ${state} is at ${lat}, ${lon}.`,
        halo(wheat) +
          path('M36 101L133 79 219 103 324 79V136L218 159 133 136 36 159Z', paper, 2, paper) +
          path('M133 79L219 103V159L133 136Z', sage, 1, sage) +
          rect(26, 20, 308, 44, paper, 22) +
          search(50, 40) +
          text(77, 47, name, 16, ink, 'start') +
          chip(265, 42, 111, state) +
          pin(88, 109) +
          rect(115, 92, 213, 44, green, 8) +
          text(222, 120, lat + ', ' + lon, 16, paper),
      );
    }
    case 'duckdb-hourly-rain-forecast': {
      return scene(
        'London. ' +
          result
            .map(([date, peak, total]) => `${day(date)} peak hourly chance ${peak}%, forecast total ${total} mm.`)
            .join(' '),
        halo(wheat) +
          rows(
            [...result].sort((a, b) => String(a[0]).localeCompare(String(b[0]))),
            ([date, peak, total], i) => {
              const x = 98 + 164 * i,
                color = Number(peak) > 50 ? blue : green;
              return (
                rect(x - 75, 14, 150, 152) +
                text(x, 37, day(date), 14, muted) +
                dot(x - 30, 84, 19, color) +
                dot(x - 6, 71, 24, color) +
                dot(x + 24, 80, 23, color) +
                rect(x - 32, 76, 56, 27, color) +
                text(x, 90, peak + '%', 17, paper) +
                repeat(Number(total) > 1 ? 5 : 1, (j) =>
                  path(`M${x + (j - (Number(total) > 1 ? 2 : 0)) * 14} 110l-3 9`, blue, 3),
                ) +
                text(x, 148, total + ' mm', 17, color)
              );
            },
          ),
      );
    }
    case 'duckdb-air-quality-hourly': {
      const max = Number(result[0][2]);
      return scene(
        `Los Angeles PM2.5 averages by six-hour period. The highest mean is ${max} µg/m³ starting at ${hour(result[0][0])} UTC.`,
        rect(15, 10, 330, 160) +
          text(180, 33, 'Mean PM2.5 · µg/m³', 15, ink) +
          rows(
            [...result].sort((a, b) => String(a[0]).localeCompare(String(b[0]))),
            ([date, , mean], i) => {
              const y = 58 + 30 * i,
                w = (150 * Number(mean)) / max;
              return (
                text(30, y + 5, hour(date), 13, muted, 'start') +
                rect(89, y - 6, 150, 12, sage, 6) +
                rect(89, y - 6, w, 12, Number(mean) === max ? rust : green, 6) +
                text(323, y + 5, Number(mean).toFixed(2), 15, ink, 'end')
              );
            },
          ),
      );
    }
    case 'duckdb-weather-time-zones':
      return scene(
        'New York’s repeated hour. ' +
          result
            .map(
              ([utc, local, offset, temp]) => `${hour(utc)} UTC is ${hour(local)} local at UTC${offset}, ${temp}°C.`,
            )
            .join(' '),
        halo() +
          rows(result, ([utc, local, offset, temp], i) => {
            const x = 97 + i * 166;
            const angle = (Number(hour(local).slice(0, 2)) * Math.PI) / 6;
            return (
              rect(x - 74, 13, 148, 154) +
              text(x, 36, hour(utc) + ' UTC', 13, muted) +
              dot(x, 81, 35, i ? blue : green) +
              dot(x, 81, 31, paper) +
              repeat(12, (j) =>
                dot(x + Math.sin((j * Math.PI) / 6) * 26, 81 - Math.cos((j * Math.PI) / 6) * 26, 1.3, muted),
              ) +
              path(`M${x} 59V81l${Math.sin(angle) * 17} ${-Math.cos(angle) * 17}`, pine, 3) +
              dot(x, 81, 3.5, rust) +
              text(x, 136, hour(local) + ' · UTC' + offset, 13) +
              text(x, 157, temp + '°C', 13, i ? blue : green)
            );
          }),
      );
    case 'duckdb-earthquake-distance': {
      const km = next.slice(0, 4);
      const x = (n: Cell) => 35 + Number(n) * 2.4;
      return scene(
        `${result.length} epicenters are within 100 km of Tokyo. The nearest is ${km[0][1]} km away.`,
        rect(10, 12, 340, 156) +
          rect(35, 57, 240, 80, sage, 0) +
          text(31, 39, 'Distance from Tokyo', 15, ink, 'start') +
          text(275, 39, '100 km', 14, rust) +
          path('M275 48V143', rust, 2, 'none', '4 4') +
          path('M35 97H322', pine) +
          dot(35, 97, 6, pine) +
          text(35, 119, '0', 12, muted) +
          rows(km, ([, v], i) => {
            const cx = x(v),
              color = Number(v) <= 100 ? green : rust;
            return (
              path(`M${cx} 97v${i % 2 ? 18 : -18}`, color) +
              dot(cx, 97, 4.5, color) +
              text(cx, i % 2 ? 131 : 73, v, 13, color)
            );
          }),
      );
    }
    case 'duckdb-earthquake-weekly-counts':
      return scene(
        `Eight weeks of USGS events with magnitude at least 6.5. Weekly counts are ${result.map((r) => r[1]).join(', ')}.`,
        rect(12, 10, 336, 160) +
          text(180, 35, 'Weekly events · M6.5 and up', 15, ink) +
          path('M27 130H333', rule) +
          rows(result, ([date, count], i) => {
            const x = 47 + 38 * i,
              h = Number(count) * 29;
            return (
              (count ? rect(x - 12, 129 - h, 24, h, blue, 4) : dot(x, 128, 3, rust)) +
              text(x, 118 - h, count, 14, count ? blue : rust) +
              text(x, 151, day(date).split(' ')[1], 12, muted)
            );
          }) +
          text(123, 66, 'Jan', 12, muted) +
          text(275, 66, 'Feb', 12, muted) +
          path('M218 55V157', rule, 1, 'none', '3 4'),
      );
    case 'duckdb-earthquake-geojson':
      return scene(
        `Three GeoJSON points. The first pair is longitude ${data[0][3]} followed by latitude ${data[0][2]}.`,
        halo() +
          rect(13, 16, 334, 148) +
          text(85, 43, 'Longitude', 13, muted) +
          text(273, 43, 'Latitude', 13, muted) +
          text(85, 70, data[0][3], 18, green) +
          text(273, 70, data[0][2], 18, blue) +
          text(30, 69, '[', 24, muted) +
          text(330, 69, ']', 24, muted) +
          text(180, 68, ',', 24, ink) +
          path('M85 79v13h188V79M180 92v20', rule, 2) +
          chip(180, 128, 137, 'GeoJSON Point') +
          pin(73, 144) +
          pin(287, 144),
      );
    case 'duckdb-tide-high-low': {
      const times = data.map((row) => Date.parse(String(row[0]).replace(' ', 'T') + 'Z'));
      const x = (i: number) => 33 + (294 * (times[i] - times[0])) / (times[times.length - 1] - times[0]);
      const y = (i: number) => 122 - Number(data[i][2]) * 37;
      const wave = data
        .map((_, i) => {
          if (i === 0) return 'M' + x(i) + ' ' + y(i);
          const middle = (x(i) + x(i - 1)) / 2;
          return `C${middle} ${y(i - 1)} ${middle} ${y(i)} ${x(i)} ${y(i)}`;
        })
        .join(' ');
      return scene(
        `NOAA predictions at The Battery. The largest rise is ${result[0][2]} metres from ${hour(result[0][0])} to ${hour(result[0][1])} UTC on January 2.`,
        rect(10, 10, 340, 160) +
          text(29, 35, 'Largest rise', 14, ink, 'start') +
          chip(265, 32, 119, result[0][2] + ' m', blue) +
          path(wave + 'V142H33Z', sage, 1, sage) +
          path(wave, blue, 2.5) +
          rows(data, ([time], i) =>
            dot(
              x(i),
              y(i),
              time === result[0][0] || time === result[0][1] ? 6 : 4,
              time === result[0][0] || time === result[0][1] ? rust : blue,
            ),
          ) +
          text(86, 158, 'Jan 1', 12, muted) +
          text(268, 158, 'Jan 2', 12, muted),
      );
    }
    case 'duckdb-weather-station-nearest':
      return scene(
        result.map(([town, station, km]) => `${town}’s nearest NOAA candidate is ${station} at ${km} km.`).join(' '),
        halo(wheat) +
          rows(result, ([town, station, km], i) => {
            const x = 98 + 164 * i,
              color = i ? blue : green;
            return (
              rect(x - 75, 13, 150, 154) +
              text(x, 39, town, 16, ink) +
              dot(x, 69, 5, color) +
              repeat(2, (j) => {
                const radius = 13 + j * 9;
                return path(
                  `M${x - radius * 0.7} ${69 - radius * 0.7}a${radius} ${radius} 0 0 0 0 ${radius * 1.4}M${x + radius * 0.7} ${69 - radius * 0.7}a${radius} ${radius} 0 0 1 0 ${radius * 1.4}`,
                  color,
                  2.5,
                );
              }) +
              path(`M${x - 11} 105l11-31 11 31m-18-7h14`, color, 3) +
              text(x, 127, station, 15, color) +
              text(x, 150, km + ' km', 14, muted)
            );
          }),
      );
    default:
      return undefined;
  }
}
