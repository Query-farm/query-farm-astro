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
  day,
  rows,
  scene,
  halo,
  type TutorialArt,
} from './art-shapes';
import type { TutorialFixture } from '../../data/tutorial-fixtures';

export function developerArt(demo: TutorialFixture): TutorialArt | undefined {
  const data = demo.sampleTables?.[0]?.rows;
  const [first, second, last] = demo.examples.map((e) => e.expectedRows);
  if (!data || !first || !second || !last) return;
  switch (demo.slug) {
    case 'duckdb-github-release-cadence': {
      const [tags, dates] = first[0],
        [date, versions] = second[0];
      return scene(
        `${tags} published tags cover ${dates} release days. ${versions} share ${day(date)}.`,
        halo(wheat) +
          rect(22, 25, 114, 121) +
          rect(22, 25, 114, 31, green, 6) +
          text(79, 47, 'Release day', 13, paper) +
          text(79, 87, day(date), 21) +
          text(79, 112, String(date).slice(0, 4), 15, muted) +
          path('M136 82H156Q168 82 168 70V55Q168 43 180 43H216M156 82Q168 82 168 94V107Q168 119 180 119H216') +
          String(versions)
            .split(', ')
            .slice(0, 2)
            .map((v, i) => {
              const y = 43 + i * 76,
                bg = i ? blue : green;
              return (
                path(`M202 ${y}l24-22h103v44H226Z`, bg, 1, bg) +
                dot(228, y, 4, paper) +
                text(278, y + 6, v, 17, paper)
              );
            })
            .join('') +
          chip(180, 154, 185, tags + ' tags on ' + dates + ' days', pine),
      );
    }
    case 'duckdb-github-pull-request-cycle-time': {
      const [count, mean, median] = last[0];
      return scene(
        `Of ${first[0][0]} closed pull requests, ${count} merged. Median wait ${median} hours, average ${mean} hours.`,
        halo() +
          rect(10, 25, 160, 130, pine) +
          rect(190, 25, 160, 130) +
          path('M54 52V81M54 63Q54 72 63 72H116Q126 72 126 62V52', gold, 3) +
          dot(54, 52, 6, paper) +
          dot(54, 81, 6, paper) +
          dot(126, 52, 6, paper) +
          text(90, 118, count + ' merges', 17, paper) +
          text(90, 139, first[0][0] + ' closed', 13, wheat) +
          text(270, 54, 'Median', 13, muted) +
          text(270, 88, median + ' h', 26, green) +
          path('M207 103H333', rule, 1) +
          text(270, 133, 'Mean ' + mean + ' h', 15),
      );
    }
    case 'duckdb-github-language-breakdown': {
      const colors = [green, gold, blue, rust];
      let x = 27;
      return scene(
        'Code bytes by language. ' + last.map(([name, , pct]) => name + ' ' + pct + '%').join(', ') + '.',
        rect(10, 16, 340, 148) +
          text(27, 43, 'Share of code bytes', 15, ink, 'start') +
          rows(last, ([name, , pct], i) => {
            const width = Number(pct) * 3.06,
              left = x;
            x += width;
            const cx = 33 + (i % 2) * 161,
              cy = 105 + Math.floor(i / 2) * 31;
            return (
              rect(left, 57, width, 19, colors[i], 0) +
              dot(cx, cy, 6, colors[i]) +
              text(cx + 15, cy + 5, name, 13, ink, 'start') +
              text(cx + 135, cy + 5, pct + '%', 13, ink, 'end')
            );
          }),
      );
    }
    case 'duckdb-github-actions-failure-rate': {
      const [attempts, failed, pct] = second[0],
        success = Number(attempts) - Number(failed);
      return scene(
        `${failed} of ${attempts} eligible GitHub Actions runs failed. The rate is ${pct}%.`,
        rect(14, 17, 332, 146) +
          text(107, 47, 'Eligible attempts', 14) +
          Array.from({ length: Number(attempts) }, (_, i) =>
            dot(43 + (i % 9) * 16, 69 + Math.floor(i / 9) * 19, 6, i < success ? green : rust),
          ).join('') +
          text(107, 139, failed + ' failed', 13, rust) +
          rect(205, 28, 128, 124, pine) +
          text(269, 87, pct + '%', 28, gold) +
          text(269, 113, 'failure rate', 14, paper),
      );
    }
    case 'duckdb-hacker-news-domains':
      return scene(
        'The highest average scores among repeat Hacker News hosts. ' +
          last
            .slice(0, 3)
            .map(([name, , n]) => name + ' ' + n)
            .join(', ') +
          '.',
        rect(9, 15, 342, 150) +
          rect(22, 26, 26, 26, rust, 5) +
          path('M28 44l7-10 7 10Z', paper, 1, paper) +
          text(62, 45, 'Points per story', 15, ink, 'start') +
          rows(last.slice(0, 3), ([host, , score], i) => {
            const y = 75 + 32 * i;
            return (
              text(25, y + 4, host, 13, ink, 'start') +
              rect(124, y - 8, (135 * Number(score)) / Number(last[0][2]), 16, i ? green : rust, 4) +
              text(332, y + 5, Number(score).toFixed(1), 14, ink, 'end')
            );
          }),
      );
    case 'duckdb-rss-to-sql':
      return scene(
        `The three most recent publishing dates contain ${last.length} posts. ${day(second[0][0])} alone has ${second[0][1]}.`,
        halo() +
          rect(17, 26, 104, 123, rust) +
          dot(47, 88, 6, paper) +
          path('M43 67a25 25 0 0 1 25 25M43 48a44 44 0 0 1 44 44', paper, 5) +
          text(69, 127, last.length + ' posts', 16, paper) +
          arrow(130, 88, 29) +
          rows(second, ([date, n], i) => {
            const y = 22 + 48 * i;
            return (
              rect(169, y, 175, 38) +
              text(184, y + 24, day(date), 14, ink, 'start') +
              Array.from(
                { length: Number(n) },
                (_, j) =>
                  rect(277 + j * 28, y + 7, 20, 24, green, 3) +
                  path(`M${281 + j * 28} ${y + 14}h12m-12 6h9`, paper, 1.5),
              ).join('')
            );
          }),
      );
    case 'duckdb-business-days-between-dates': {
      const [date, before, through] = last[1];
      return scene(
        'For the request opened November 23, ' +
          before +
          ' workdays precede ' +
          day(date) +
          ' and ' +
          through +
          ' include it.',
        halo(wheat) +
          rect(16, 25, 328, 129) +
          text(180, 50, 'Count through ' + day(date), 16) +
          ['Mon', 'Tue', 'Wed', 'Thu', 'Fri']
            .map((d, i) => {
              const x = 60 + 60 * i,
                off = i === 3;
              return (
                text(x, 76, d, 13, muted) +
                dot(x, 102, 18, off ? wheat : green) +
                text(x, 107, Number(String(data[0][0]).slice(-2)) + i, 14, off ? rust : paper)
              );
            })
            .join('') +
          text(240, 140, 'Holiday', 12, rust) +
          text(118, 140, through + ' workdays', 13, green),
      );
    }
    case 'duckdb-iso-week-year': {
      const [label, start, finish, n] = last[0];
      return scene(
        `${label} spans ${n} days from ${day(start)} through ${day(finish)}, across the calendar year.`,
        halo() +
          rect(11, 19, 338, 136) +
          text(109, 49, 'December', 14) +
          text(272, 49, 'January', 14) +
          rows(data.slice(0, 7), ([date], i) => {
            const x = 42 + i * 46;
            return (
              rect(x - 20, 63, 40, 41, i < 4 ? sage : wheat, 6) + text(x, 90, Number(String(date).slice(-2)), 16)
            );
          }) +
          path('M23 113v6q0 9 9 9h295q9 0 9-9v-6') +
          chip(180, 133, 117, label),
      );
    }
    case 'duckdb-ics-calendar-overlap': {
      const x = (t: unknown) =>
        118 +
        ((Date.parse(String(t).replace(' ', 'T') + 'Z') - Date.parse(String(data[0][1]).replace(' ', 'T') + 'Z')) /
          60000) *
          1.35;
      return scene(
        'Workshop overlaps Standup by ' +
          last[1][2] +
          ' minutes and Demo by ' +
          last[0][2] +
          ' minutes. Debrief starts when Demo ends.',
        rect(11, 11, 338, 158) +
          [0, 1, 2]
            .map(
              (i) =>
                path(`M${118 + i * 81} 44V154`, rule, 1.5, 'none', '3 4') +
                text(118 + i * 81, 33, 9 + i + ':00', 12, muted),
            )
            .join('') +
          rows(data, ([name, begin, end], i) => {
            const y = 58 + i * 29;
            return (
              text(26, y + 4, name, 13, ink, 'start') +
              rect(x(begin), y - 9, x(end) - x(begin), 18, [green, rust, blue, gold][i], 4)
            );
          }),
      );
    }
    case 'duckdb-fix-mojibake':
      return scene(
        'Two encoding repairs. ' + first.map(([, old, fixed]) => old + ' becomes ' + fixed).join('. ') + '.',
        halo(wheat) +
          text(87, 36, 'Imported', 13, muted) +
          text(274, 36, 'Repaired', 13, green) +
          rows(first, ([, raw, fixed], i) => {
            const y = 70 + i * 56;
            return (
              rect(11, y - 22, 151, 44) +
              text(86, y + 6, raw, 17, rust) +
              arrow(170, y, 22) +
              rect(202, y - 22, 147, 44, green) +
              text(275, y + 6, fixed, 17, paper)
            );
          }),
      );
    case 'duckdb-mongodb-objectid-timestamp': {
      const [oid, stamp] = data[0];
      return scene(
        'The first eight hex characters of ObjectId ' + oid + ' encode ' + stamp + ' UTC.',
        halo() +
          rect(14, 24, 332, 61, pine) +
          rect(27, 38, 107, 33, gold, 6) +
          text(80, 60, String(oid).slice(0, 8), 16) +
          text(231, 60, String(oid).slice(8), 16, paper) +
          path('M80 85v34q0 12 12 12h31m-7-6 7 6-7 6', green, 3) +
          rect(133, 98, 211, 65) +
          text(238, 124, day(String(stamp).slice(0, 10)) + ' · ' + String(stamp).slice(0, 4), 14, muted) +
          text(238, 147, String(stamp).slice(11) + ' UTC', 17, green),
      );
    }
    case 'duckdb-gzip-vs-zstd': {
      const [copies, , gz, , zst] = last[last.length - 1];
      return scene(
        `A single batch of ${copies} repeated lines compresses to ${gz} bytes with gzip or ${zst} with zstd.`,
        rect(20, 15, 320, 150) +
          text(180, 44, copies + ' repeated lines', 15) +
          [gz, zst]
            .map((v, i) => {
              const y = 76 + i * 46;
              return (
                text(39, y + 5, i ? 'zstd' : 'gzip', 15, ink, 'start') +
                rect(97, y - 14, (145 * Number(v)) / Math.max(Number(gz), Number(zst)), 28, i ? green : blue, 4) +
                text(318, y + 5, v + ' B', 15, ink, 'end')
              );
            })
            .join(''),
      );
    }
    case 'duckdb-text-language-detection':
      return scene(
        `Of ${first[0][0]} messages, ${last.find((r) => r[0] === 'review')?.[1]} need review at the 0.8 confidence cutoff.`,
        halo(wheat) +
          rect(14, 50, 114, 79, pine, 15) +
          path('M32 128v18l19-18', pine, 1, pine) +
          text(71, 85, first[0][0], 24, gold) +
          text(71, 108, 'messages', 14, paper) +
          path('M128 89H200M158 89V44q0-11 11-11h31M158 89v47q0 11 11 11h31') +
          rows(last, ([label, n], i) => {
            const y = 33 + i * 57;
            return (
              rect(192, y - 21, 150, 42, label === 'review' ? wheat : paper) +
              text(210, y + 5, label, 15, ink, 'start') +
              dot(317, y, 14, label === 'review' ? rust : green) +
              text(317, y + 5, n, 14, paper)
            );
          }),
      );
    default:
      return undefined;
  }
}
