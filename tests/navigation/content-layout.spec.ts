import { test, expect, type Page } from '@playwright/test';

const products = ['rowfence', 'orchard', 'crossfield', 'haybarn', 'cupola', 'grainlift', 'extensions']
  .map(name => `/products/${name}/`).concat('/vgi/');

async function ready(page: Page, path: string, width: number) {
  await page.setViewportSize({ width, height: 1000 });
  const response = await page.goto(path, { waitUntil: 'domcontentloaded' });
  expect(response?.status(), path).toBe(200);
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
}

async function checkEdges(page: Page) {
  const issues = await page.evaluate(() => {
    const nav = document.querySelector('.qf-site-nav')!.getBoundingClientRect();
    return [...document.querySelectorAll('.qf-container, .marketing-wrap, .section-container, .product-edition')]
      .filter(e => e.getBoundingClientRect().width > 0 && !e.closest('.fieldwork-hero--photograph'))
      .filter(e => !e.parentElement?.closest('.qf-container, .marketing-wrap, .section-container'))
      .flatMap(e => {
        const r = e.getBoundingClientRect();
        return Math.abs(r.left - nav.left) > 1 || Math.abs(r.right - nav.right) > 1
          ? [{ element: e.className, left: r.left, right: r.right, expected: [nav.left, nav.right] }] : [];
      });
  });
  expect(issues).toEqual([]);
}

test('every product uses the same hero grid, body edges and section spacing', async ({ page }) => {
  test.setTimeout(180_000);
  for (const width of [390, 1440, 1920]) {
    let baseline: unknown;
    for (const path of products) {
      await ready(page, path, width);
      await expect(page.locator('.product-hero')).toHaveCount(1);
      await checkEdges(page);
      const metrics = await page.locator('.product-hero').evaluate(hero => {
        const title = hero.querySelector('h1')!;
        const copy = hero.querySelector('.product-hero__copy')!;
        return {
          left: title.getBoundingClientRect().left,
          top: copy.getBoundingClientRect().top - hero.getBoundingClientRect().top,
          padding: getComputedStyle(hero).paddingBlock,
          titleSize: getComputedStyle(title).fontSize,
          columns: getComputedStyle(hero.querySelector('.product-hero__layout')!).gridTemplateColumns,
        };
      });
      baseline ??= metrics;
      expect(metrics, `${path} at ${width}`).toEqual(baseline);
      await expect(page.locator('.product-hero__media img').first()).toBeVisible();
      expect(await page.locator('.product-hero__media img').first().evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
      const sectionPadding = await page.locator('section.qf-section').evaluateAll(sections => sections.map(e => getComputedStyle(e).paddingBlock));
      for (const padding of sectionPadding) expect(padding).toBe((metrics as { padding: string }).padding);
    }
  }
});

test('blog, company, catalog and service pages align with the site navigation', async ({ page }) => {
  test.setTimeout(180_000);
  // This test measures our page frame. The external booking application has
  // separate journey checks; its iframe must not hold WebKit navigation open.
  await page.route(/^https:\/\/(?:app\.)?cal\.com\//, route => route.abort());
  for (const width of [390, 1440]) {
    for (const path of ['/products/', '/blog/', '/tutorials/', '/consulting/', '/company/about/', '/company/contact/', '/company/schedule/', '/company/newsletter/', '/company/media-kit/', '/vision/']) {
      await ready(page, path, width);
      await checkEdges(page);
      const copy = page.locator('.fieldwork-hero--photograph .fieldwork-hero__copy');
      if (await copy.count()) {
        const left = await copy.evaluate(e => e.getBoundingClientRect().left + parseFloat(getComputedStyle(e).paddingLeft));
        expect(left).toBeCloseTo((await page.locator('.qf-site-nav').boundingBox())!.x, 0);
      }
    }
  }
});

test('secondary navigation has one fixed height on every viewport', async ({ page }) => {
  test.setTimeout(180_000);
  for (const width of [320, 390, 768, 1024, 1440]) {
    for (const path of [...products, '/blog/', '/tutorials/', '/vgi/docs/python/']) {
      await ready(page, path, width);
      const bar = page.locator('.qf-section-nav, .vgi-docs-subnav');
      await expect(bar, `${path} at ${width}`).toHaveCount(1);
      expect((await bar.boundingBox())!.height, `${path} at ${width}`).toBe(52);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      expect(overflow, `${path} at ${width}`).toBeLessThanOrEqual(1);
      const row = bar.locator('.qf-subnav-row');
      if (await row.count()) expect((await row.boundingBox())!.height).toBe(51);
    }
  }
});

test('product menus escape the scrolling bar and Orchard search still works', async ({ page }) => {
  for (const width of [390, 1440]) {
    for (const [path, label] of [['/vgi/', 'Architecture'], ['/products/haybarn/', 'Extensions']]) {
      await ready(page, path, width);
      const summary = page.locator('.qf-section-nav summary').filter({ hasText: label }).first();
      await summary.click();
      const panel = summary.locator('..').locator('.qf-subnav-panel');
      await expect(panel).toBeVisible();
      const box = (await panel.boundingBox())!;
      const bar = (await page.locator('.qf-section-nav').boundingBox())!;
      expect(box.y).toBeGreaterThanOrEqual(bar.y + bar.height - 1);
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
      await page.keyboard.press('Escape');
      await expect(panel).toBeHidden();
    }
  }
  await ready(page, '/products/orchard/', 390);
  await page.locator('#lp-q').fill('stripe');
  await page.locator('#lp-search button[type="submit"]').click();
  await expect(page).toHaveURL(/\/products\/orchard\/connectors\/?\?q=stripe/);
});

test('articles keep readable text inside the shared page grid', async ({ page }) => {
  for (const width of [390, 1440]) {
    for (const library of ['/blog/', '/tutorials/']) {
      await ready(page, library, width);
      const href = await page.locator('main article h2 a, main article h3 a').first().getAttribute('href');
      expect(href).toBeTruthy();
      await ready(page, href!, width);
      await checkEdges(page);
      const title = (await page.locator('h1').boundingBox())!;
      expect(title.width).toBeLessThanOrEqual(720);
      const prose = page.locator('.qf-prose > p').first();
      if (await prose.count()) {
        const bounds = (await prose.boundingBox())!;
        expect(bounds.width).toBeLessThanOrEqual(720);
        expect(bounds.x).toBeCloseTo(title.x, 0);
      }
      expect((await page.locator('.qf-section-nav').boundingBox())!.height).toBe(52);
    }
  }
});
