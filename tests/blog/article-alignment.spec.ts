import { expect, test } from '@playwright/test';
import { readdirSync, readFileSync } from 'node:fs';

// One tab per batch. The position of each outer box matters here, independently
// of the alignment of text within it or the scroll width of a long SQL line.
test.use({ trace: 'off' });
const widths = [1440, 820, 390];
for (const collection of ['blog', 'tutorials']) {
  const directory = `src/content/${collection}`;
  const routes = readdirSync(directory).filter(file => /\.mdx?$/.test(file))
    .filter(file => process.env.INCLUDE_DRAFTS === 'true' ||
      !/^draft:\s*true\s*$/m.test(readFileSync(`${directory}/${file}`, 'utf8').split('---', 2)[1]))
    .map(file => `/${collection}/${file.replace(/\.mdx?$/, '')}/`);

  for (let start = 0; start < routes.length; start += 20) {
    const batch = routes.slice(start, start + 20);
    test(`${collection} article alignment, pages ${start + 1}–${start + batch.length}`, async ({ page }) => {
      for (const route of batch) {
        await page.goto(route, { waitUntil: 'domcontentloaded' });
        const prose = page.locator('.article-body > .qf-prose');
        await expect(prose, route).toBeVisible();
        await page.evaluate(() => document.fonts.ready.then(() => undefined));
        for (const width of widths) {
          await page.setViewportSize({ width, height: 900 });
          const issues = await prose.evaluate(container => {
            const body = container.getBoundingClientRect();
            const errors: string[] = [];
            for (const child of container.children) {
              const box = child.getBoundingClientRect();
              if (!box.width || !box.height || ['absolute', 'fixed'].includes(getComputedStyle(child).position)) continue;
              const label = [child.localName, child.classList[0]].filter(Boolean).join('.');
              const shift = (box.left + box.right - body.left - body.right) / 2;
              if (Math.abs(shift) > 1) errors.push(`${label} shifted ${shift}px`);
              if (box.width > body.width + 1) errors.push(`${label} wider than article`);
              if (child.matches('.code-block-wrapper, .pdf-query, .tutorial-example, .tutorial-result, .expressive-code')
                  && Math.abs(box.width - body.width) > 1) errors.push(`${label} narrower than code column`);
            }
            return errors;
          });
          expect.soft(issues, `${route} at ${width}px`).toEqual([]);
        }
      }
    });
  }
}
