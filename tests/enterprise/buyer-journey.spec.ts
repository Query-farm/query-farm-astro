import { test, expect } from '@playwright/test';

test('an enterprise buyer can find the offering, download collateral, and discuss an implementation', async ({ page, request }) => {
  await page.route('https://challenges.cloudflare.com/**', route => route.abort());
  await page.goto('/');
  await page.getByRole('link', { name: 'Explore the enterprise platform', exact: true }).click();
  await expect(page).toHaveURL(/\/enterprise\/$/);
  await expect(page.locator('h1')).toHaveText('Make your systems work together.');
  await expect(page.locator('.qf-primary-link[aria-current=page]')).toHaveText('Enterprise');
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', 'https://query.farm/enterprise/');
  const resources = page.locator('[data-enterprise-resource]');
  await expect(resources).toHaveCount(4);
  for (const link of await resources.all()) {
    const href = await link.getAttribute('href');
    const response = await request.get(href!);
    expect(response.status()).toBe(200);
    expect((await response.body()).subarray(0, 5).toString()).toBe('%PDF-');
  }
  await page.getByRole('link', { name: 'Discuss your platform', exact: true }).first().click();
  await expect(page.locator('[name=topic]')).toHaveValue('Enterprise data platform');
  let sent: Record<string, string> | undefined;
  await page.route('**/api/enquiry', route => {
    sent = route.request().postDataJSON();
    return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, accepted: true, enquiry_id: '11111111-1111-4111-8111-111111111111' }) });
  });
  await page.getByLabel('Name', { exact: true }).fill('Test Buyer');
  await page.getByLabel('Work email').fill('buyer@example.com');
  await page.getByRole('textbox', { name: 'Company (optional)' }).fill('Example Company');
  await page.getByLabel('What workflow should we explore?').fill('We need a shared customer workflow across billing and support.');
  await page.getByRole('button', { name: 'Discuss your deployment' }).click();
  await expect(page.locator('[data-enquiry-sent]')).toBeVisible();
  expect(sent?.topic).toBe('Enterprise data platform');
  expect(sent?.page).toBe('/enterprise/implementation/');
  expect(sent?.company).toBe('Example Company');
});

test('implementation submission failure preserves the brief and offers a recovery path', async ({ page }) => {
  await page.route('https://challenges.cloudflare.com/**', route => route.abort());
  await page.route('**/api/enquiry', route => route.fulfill({ status: 502, contentType: 'application/json', body: JSON.stringify({ ok: false, reason: 'send_failed', error: 'Please email hello@query.farm instead.' }) }));
  await page.goto('/enterprise/implementation/#discuss');
  await page.getByLabel('Name', { exact: true }).fill('Test Buyer');
  await page.getByLabel('Work email').fill('buyer@example.com');
  const brief = 'We need the same approved metric in a browser and an application.';
  await page.getByLabel('What workflow should we explore?').fill(brief);
  await page.getByRole('button', { name: 'Discuss your deployment' }).click();
  await expect(page.locator('[data-enquiry-status]')).toContainText('hello@query.farm');
  await expect(page.getByLabel('What workflow should we explore?')).toHaveValue(brief);
  await expect(page.locator('[data-enquiry-sent]')).toBeHidden();
});

test('enterprise pages fit desktop and mobile and keep a usable navigation', async ({ page }) => {
  await page.route('https://challenges.cloudflare.com/**', route => route.abort());
  for (const width of [390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    for (const path of ['/', '/enterprise/', '/enterprise/architecture/', '/enterprise/implementation/']) {
      await page.goto(path);
      await expect(page.locator('h1')).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${path} at ${width}px`).toBe(true);
      const brokenImages = await page.locator('main img').evaluateAll(images => images.filter(image => (image as HTMLImageElement).complete && !(image as HTMLImageElement).naturalWidth).map(image => image.getAttribute('src')));
      expect(brokenImages).toEqual([]);
    }
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Open site menu' }).click();
  await expect(page.getByRole('dialog').getByRole('link', { name: 'Enterprise', exact: true })).toHaveAttribute('href', '/enterprise/');
});
