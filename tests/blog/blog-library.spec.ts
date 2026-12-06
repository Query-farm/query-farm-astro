import { test, expect } from '@playwright/test';

test('the branded library includes every published article once and keeps SEO metadata', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/blog/');
  await expect(page.getByRole('heading', { name: 'The work behind the tools.', exact: true })).toBeVisible();
  await expect(page.locator('body')).toHaveClass(/fieldwork-site/);
  await expect(page.locator('[data-blog-controls]')).toBeVisible();
  const ids = await page.locator('[data-blog-post]').evaluateAll(posts => posts.map(p => p.getAttribute('data-blog-post')));
  expect(ids.length).toBeGreaterThan(10);
  expect(new Set(ids).size).toBe(ids.length);
  await expect(page.locator('[data-blog-post]:visible')).toHaveCount(10);
  await expect(page.locator('[data-blog-prev]')).toBeDisabled();
  await expect(page.locator('[data-blog-next]')).toBeEnabled();
  await expect(page.locator('[data-blog-count]')).toHaveText(`1–10 of ${ids.length} articles`);
  expect(await page.title()).toContain('DuckDB, Arrow & Data Engineering Blog');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /\/blog\/?$/);
  expect(await page.locator('script[type="application/ld+json"]').allTextContents()).toEqual(expect.arrayContaining([expect.stringContaining('BlogPosting')]));
  expect(errors).toEqual([]);
});

test('search, topics and pagination preserve their state through navigation', async ({ page }) => {
  await page.goto('/blog/');
  await expect(page.locator('[data-blog-controls]')).toBeVisible();
  const firstPage = await page.locator('[data-blog-post]:visible').first().getAttribute('data-blog-post');
  await page.locator('[data-blog-next]').click();
  await expect(page).toHaveURL(/page=2/);
  const secondPage = await page.locator('[data-blog-post]:visible').first().getAttribute('data-blog-post');
  expect(secondPage).not.toBe(firstPage);
  await page.reload();
  await expect(page.locator('[data-blog-page]')).toContainText('Page 2');
  expect(await page.locator('[data-blog-post]:visible').first().getAttribute('data-blog-post')).toBe(secondPage);
  await page.goBack();
  await expect(page.locator('[data-blog-page]')).toContainText('Page 1');
  await page.getByLabel('Search articles', { exact: true }).fill('orchard');
  await expect(page).toHaveURL(/q=orchard/);
  const matches = await page.locator('[data-blog-post]:visible').evaluateAll(posts => posts.every(p => JSON.parse(p.getAttribute('data-search')!).text.toLowerCase().includes('orchard')));
  expect(matches).toBe(true);
  await page.getByLabel('Filter by topic', { exact: true }).selectOption('vgi');
  await expect(page).toHaveURL(/topic=vgi/);
  expect(await page.locator('[data-blog-post]:visible').evaluateAll(posts => posts.every(p => JSON.parse(p.getAttribute('data-search')!).topics.includes('vgi')))).toBe(true);
  await page.getByLabel('Search articles', { exact: true }).fill('no-matching-query-farm-article');
  await expect(page.locator('[data-blog-empty]')).toBeVisible();
  await expect(page.locator('[data-blog-pagination]')).toBeHidden();
  await page.getByRole('button', { name: 'Show all articles' }).click();
  await expect(page.locator('[data-blog-post]:visible')).toHaveCount(10);
  await expect(page.getByLabel('Search articles', { exact: true })).toBeFocused();
  await expect(page).toHaveURL(/\/blog\/$/);
  await page.goto('/blog/?topic=invalid-topic&page=-20');
  await expect(page.locator('[data-blog-controls]')).toBeVisible();
  await expect(page.getByLabel('Filter by topic', { exact: true })).toHaveValue('');
  await expect(page.locator('[data-blog-page]')).toContainText('Page 1');
});

test('topic pages share the design and thin archives retain noindex', async ({ page, request }) => {
  await page.goto('/blog/');
  const thinTopic = await page.locator('#blog-topic option').evaluateAll(options => options.find(o => /\(1\)$/.test(o.textContent ?? ''))?.getAttribute('value'));
  expect(thinTopic).toBeTruthy();
  const thin = await request.get(`/blog/tags/${thinTopic}/`);
  expect(thin.status()).toBe(200);
  expect(await thin.text()).toMatch(/name="robots" content="noindex[^\"]*"/);
  await page.goto('/blog/tags/vgi/');
  await expect(page.getByRole('heading', { name: 'VGI at Query Farm.', exact: true })).toBeVisible();
  await expect(page.locator('body')).toHaveClass(/fieldwork-site/);
  await expect(page.locator('[data-blog-controls]')).toBeVisible();
  expect(await page.locator('[data-blog-post]').evaluateAll(posts => posts.every(p => JSON.parse(p.getAttribute('data-search')!).topics.includes('vgi')))).toBe(true);
  await expect(page.getByRole('link', { name: '← All articles', exact: true })).toHaveAttribute('href', '/blog/');
});

test('the library remains readable on phones and all articles are available without JavaScript', async ({ page, browser }) => {
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/blog/');
    await expect(page.locator('[data-blog-controls]')).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
    expect((await page.locator('.qf-section-nav').boundingBox())!.height).toBe(52);
    const edges = await page.evaluate(() => {
      const nav = document.querySelector('.qf-site-nav')!.getBoundingClientRect();
      const body = document.querySelector('.blog-library > .qf-container')!.getBoundingClientRect();
      return [Math.abs(nav.left - body.left), Math.abs(nav.right - body.right)];
    });
    expect(edges.every(delta => delta < 1)).toBe(true);
  }
  const context = await browser.newContext({ javaScriptEnabled: false });
  const plain = await context.newPage();
  await plain.goto('/blog/');
  expect(await plain.locator('[data-blog-post]:visible').count()).toBe(await plain.locator('[data-blog-post]').count());
  expect(await plain.locator('[data-blog-post]:visible').count()).toBeGreaterThan(10);
  await expect(plain.locator('[data-blog-controls]')).toBeHidden();
  const href = await plain.locator('[data-blog-post] h3 a').last().getAttribute('href');
  const article = await plain.goto(href!);
  expect(article?.status()).toBe(200);
  await expect(plain.locator('h1')).toBeVisible();
  await context.close();
});
