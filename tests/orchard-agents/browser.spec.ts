import { test, expect } from '@playwright/test';

test('agent request copies visible text and machine links reach full declarations', async ({ page, request }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { configurable: true,
    value: { writeText: async (text: string) => { (window as unknown as { copied: string }).copied = text; } } }));
  await page.goto('/products/orchard/connectors/color/');
  const handoff = page.locator('[data-orchard-agent]');
  await handoff.locator('summary').click();
  await handoff.getByRole('button', { name: 'Copy install command' }).click();
  expect(await page.evaluate(() => (window as unknown as { copied: string }).copied)).toBe('npx skills add Query-farm/vgi-skills --skill orchard');
  await expect(handoff.getByRole('status')).toContainText('project’s terminal');
  await handoff.getByRole('button', { name: 'Copy agent request' }).click();
  expect(await page.evaluate(() => (window as unknown as { copied: string }).copied)).toBe(await handoff.locator('[data-agent-request]').textContent());
  await expect(handoff.getByRole('status')).toContainText('Copied');
  await expect(handoff.locator('[data-agent-request]')).toContainText('protocol 3.4');
  const md = await request.get('/products/orchard/connectors/color/index.md');
  expect(md.status()).toBe(200);
  expect(md.headers()['content-type']).toContain('text/markdown');
  const results = await (await request.get('/products/orchard/api/v1/search.json?q=contrast_ratio&kind=object&connector=color')).json();
  const found = results.results.find((r: { title: string }) => r.title === 'contrast_ratio');
  expect(found).toBeTruthy();
  const object = await request.get(new URL(found.links.json).pathname);
  expect(object.status()).toBe(200);
  expect((await object.json()).object.declaration.overloads[0].return_type).toBe('DOUBLE');
  const text = await request.get(new URL(found.links.markdown).pathname);
  expect(text.status()).toBe(200);
  expect(await text.text()).toContain('Compact SQL reference');
  await expect(page.locator('[data-agent-reference]').getByRole('link', { name: 'Agent reference' })).toHaveAttribute('href', /index\.md$/);
});

test('handoff stays usable on narrow screens and without JavaScript', async ({ browser, page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto('/products/orchard/connectors/stripe/');
  await page.locator('[data-orchard-agent] summary').click();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const context = await browser.newContext({ javaScriptEnabled: false });
  const plain = await context.newPage();
  await plain.goto(new URL('/products/orchard/connectors/color/', page.url()).href);
  await plain.locator('[data-orchard-agent] summary').click();
  await expect(plain.locator('[data-agent-request]')).toBeVisible();
  await expect(plain.locator('[data-orchard-agent]').getByRole('link', { name: 'Markdown', exact: true })).toBeVisible();
  await context.close();
});

test('failed clipboard access leaves a readable request', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async () => { throw new Error('Denied'); } } }));
  await page.goto('/products/orchard/connectors/color/');
  const handoff = page.locator('[data-orchard-agent]');
  await handoff.locator('summary').click();
  await handoff.getByRole('button', { name: 'Copy agent request' }).click();
  await expect(handoff.getByRole('status')).toContainText('Select and copy');
  await expect(handoff.locator('[data-agent-request]')).toBeVisible();
});
