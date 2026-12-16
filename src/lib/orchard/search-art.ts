import type { TutorialFixture } from '../../data/tutorial-fixtures';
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
  search,
  rows,
  scene,
  halo,
  type TutorialArt,
} from './art-shapes';

export function searchArt(demo: TutorialFixture): TutorialArt | undefined {
  const data = demo.sampleTables![0].rows;
  const mid = demo.examples[1].expectedRows!;
  const result = demo.examples[2].expectedRows!;
  switch (demo.slug) {
    case 'duckdb-xml-sitemap-urls': {
      const [urls, articles] = result[0];
      return scene(
        `${urls} links in the sitemap include the tutorial index and ${articles} individual articles.`,
        halo() +
          path('M180 51V86M83 116V86H277V116', green, 2.5) +
          chip(180, 43, 156, urls + ' sitemap URLs') +
          rect(15, 104, 137, 53, paper) +
          text(84, 136, '1 index', 16) +
          rect(205, 104, 137, 53, pine) +
          text(274, 136, articles + ' articles', 16, paper),
      );
    }
    case 'duckdb-open-graph-metadata':
      return scene(
        'Three page previews, with one using the default social image.',
        halo(wheat) +
          rows(data, ([url, , image], i) => {
            const x = 10 + i * 115,
              y = i === 1 ? 16 : 37,
              def = String(image).includes('/og-image.jpg');
            return (
              rect(x, y, 108, 123) +
              rect(x + 9, y + 10, 90, 54, def ? wheat : sage, 5) +
              dot(x + 54, y + 37, 14, def ? rust : green) +
              path(`M${x + 18} ${y + 76}h72 M${x + 18} ${y + 84}h48`, rule, 3) +
              text(
                x + 54,
                y + 108,
                def ? 'Default' : String(url).includes('/products/') ? 'Orchard' : 'Home',
                13,
                def ? rust : green,
              )
            );
          }),
      );
    case 'duckdb-bot-traffic':
      return scene(
        'After filtering the two crawler signatures, the demo leads the documents page by one request.',
        halo() +
          rect(13, 15, 334, 150) +
          text(79, 40, 'Path', 13, muted) +
          text(177, 40, 'Unflagged', 13, green) +
          text(292, 40, 'Bots', 13, rust) +
          rows(result, ([url, n, b, u], i) => {
            const y = 66 + i * 37;
            return (
              text(79, y + 5, url, 15) +
              repeat(2, (j) => dot(164 + j * 27, y, 9, j < Number(n) ? green : sage)) +
              (u ? chip(293, y, 89, 'Unknown', wheat, ink) : text(293, y + 5, b, 16, rust))
            );
          }),
      );
    case 'duckdb-rag-text-chunking':
      return scene(
        'A support article is split into two twelve-token chunks and a final three-token fragment.',
        halo(wheat) +
          rect(19, 25, 92, 130) +
          repeat(7, (i) => rect(31, 42 + i * 14, i === 6 ? 37 : 68, 5, rule, 2)) +
          arrow(121, 90, 32) +
          rows(
            data,
            ([, , n], i) =>
              rect(165, 20 + i * 49, 171, 42, i === 2 ? green : paper) +
              repeat(Number(n), (j) =>
                rect(176 + (j % 6) * 11, 31 + Math.floor(j / 6) * 12, 8, 8, i === 2 ? gold : green, 2),
              ) +
              text(287, 46 + i * 49, n + ' tokens', 13, i === 2 ? paper : ink),
          ),
      );
    case 'duckdb-pivot-nba-standings':
      return scene(
        'Wins by seed for the East and West. The gap between the second seeds is six wins.',
        halo() +
          rect(29, 10, 302, 160) +
          text(88, 35, 'Seed', 13, muted) +
          text(177, 35, 'East', 13, muted) +
          text(266, 35, 'West', 13, muted) +
          rows(mid, ([seed, east, west], i) => {
            const y = 59 + 30 * i,
              c = i === 1 ? paper : ink;
            return (
              (i === 1 ? rect(45, y - 14, 270, 28, green) : '') +
              text(88, y + 5, seed, 14, c) +
              text(177, y + 5, east, 15, c) +
              text(266, y + 5, west, 15, c)
            );
          }),
      );
    case 'duckdb-unpivot-nfl-scores':
      return scene(
        'The NFL scoreboard’s first game becomes two rows, one for each side.',
        halo(wheat) +
          rect(11, 52, 133, 76, pine) +
          text(78, 81, data[0][1] + '   ' + data[0][2], 16, sage) +
          text(78, 111, data[0][3] + ' – ' + data[0][4], 21, paper) +
          arrow(155, 90, 35) +
          rows(mid.slice(0, 2), ([, side, team, n], i) => {
            const y = 31 + i * 65;
            return (
              rect(201, y, 149, 55) +
              text(218, y + 22, String(side).split('_')[0], 13, muted, 'start') +
              text(218, y + 42, team, 15, ink, 'start') +
              text(318, y + 35, n, 21, green)
            );
          }),
      );
    case 'duckdb-premier-league-table':
      return scene(
        'Manchester City and Manchester United tied on points. Goal difference separated them.',
        rect(11, 15, 338, 150, green, 13) +
          path('M33 28H327V152H33ZM180 28V152', sage, 1) +
          dot(180, 90, 34, sage) +
          dot(180, 90, 33, green) +
          rows(data.slice(3, 5), ([, , gd, points], i) => {
            const x = 106 + i * 148;
            return (
              rect(x - 63, 40, 126, 100, paper) +
              text(x, 63, i ? 'United' : 'City', 15) +
              text(x, 98, points + ' pts', 21, green) +
              text(x, 122, 'GD +' + gd, 14, rust)
            );
          }),
      );
    case 'duckdb-ga4-traffic-sources': {
      const organic = result.find(([name]) => name === 'organic')!;
      return scene(
        'Two search sources with different session counts combine to give a 56% engagement rate.',
        halo() +
          path('M141 51Q179 51 179 90Q179 129 141 129M179 90H228') +
          rows(
            mid,
            ([name, n, rate], i) =>
              rect(10, 24 + i * 78, 142, 55) +
              text(81, 46 + i * 78, String(name).split(' / ')[0], 14) +
              text(81, 66 + i * 78, n + ' visits · ' + rate + '%', 12, muted),
          ) +
          dot(280, 90, 63, green) +
          text(280, 70, 'Organic', 14, paper) +
          text(280, 103, organic[3] + '%', 26, gold) +
          text(280, 125, organic[1] + ' visits', 12, paper),
      );
    }
    case 'duckdb-ga4-event-counts': {
      const [, users, fires] = result.find(([n]) => n === 'file_download')!;
      return scene(
        `${users} users generated ${fires} downloads. One icon represents a user and one dot represents a download.`,
        halo(wheat) +
          rect(10, 19, 159, 142) +
          rect(191, 19, 159, 142, green) +
          repeat(
            Number(users),
            (i) =>
              dot(30 + (i % 7) * 20, 47 + Math.floor(i / 7) * 27, 4, green) +
              rect(24 + (i % 7) * 20, 53 + Math.floor(i / 7) * 27, 12, 7, green, 3),
          ) +
          repeat(Number(fires), (i) => dot(210 + (i % 12) * 11, 42 + Math.floor(i / 12) * 11, 3, gold)) +
          text(89, 140, users + ' users', 15) +
          text(270, 140, fires + ' downloads', 15, paper),
      );
    }
    case 'duckdb-search-console-keyword-cannibalization':
      return scene(
        'Two URLs split impressions for csv to parquet almost evenly.',
        halo() +
          path('M180 50V77M91 104V77H269V104', green, 2.5) +
          rect(83, 14, 194, 46, paper, 23) +
          search(106, 34) +
          text(193, 42, mid[0][0], 15) +
          rows(
            mid.slice(0, 2),
            ([, url, , rate], i) =>
              rect(15 + i * 178, 95, 152, 67, i ? pine : paper) +
              text(91 + i * 178, 118, new URL(String(url)).pathname, 14, i ? sage : ink) +
              text(91 + i * 178, 148, rate + '%', 22, i ? gold : green),
          ),
      );
    case 'duckdb-search-console-weekly-clicks':
      return scene(
        'Weekly clicks fell from 70 to 63 even as click-through rate rose from 5% to 6%.',
        halo(wheat) +
          rows(mid, ([date, , clicks, rate], i) => {
            const x = 91 + i * 178;
            return (
              rect(x - 77, 17, 154, 146) +
              text(x, 44, day(date), 14, muted) +
              text(x, 83, clicks + ' clicks', 20) +
              rect(x - 55, 96, 110, 8, sage, 4) +
              rect(x - 55, 96, (110 * Number(clicks)) / Number(mid[0][2]), 8, green, 4) +
              chip(x, 132, 104, rate + '% CTR', i ? green : wheat, i ? paper : ink)
            );
          }),
      );
  }
}
