import { test, expect } from '@playwright/test';

test('engineering buyers can choose a platform implementation or submit a project brief', async ({ page }) => {
  await page.route('https://challenges.cloudflare.com/**', route => route.abort());
  await page.goto('/consulting/');
  await page.getByRole('link', { name: 'Plan a platform implementation', exact: true }).click();
  await expect(page).toHaveURL(/\/enterprise\/implementation\/$/);
  await expect(page.locator('[name=topic]')).toHaveValue('Enterprise data platform');

  await page.goto('/consulting/');
  await page.getByRole('main').getByRole('link', { name: 'Discuss your project', exact: true }).click();
  await expect(page).toHaveURL(/\/consulting\/#discuss$/);
  let brief: Record<string, string> | undefined;
  await page.route('**/api/enquiry', route => {
    brief = route.request().postDataJSON();
    return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, accepted: true, enquiry_id: '22222222-2222-4222-8222-222222222222' }) });
  });
  await page.getByLabel('Name', { exact: true }).fill('Test Engineering Buyer');
  await page.getByLabel('Work email').fill('engineering@example.com');
  await page.getByRole('textbox', { name: 'Company (optional)' }).fill('Example Company');
  const message = 'Connect our existing warehouse to an internal application with controlled access.';
  await page.getByLabel('What would you like to build or improve?').fill(message);
  await page.getByRole('button', { name: 'Send project brief', exact: true }).click();
  await expect(page.locator('[data-enquiry-sent]')).toBeVisible();
  expect(brief?.topic).toBe('Consulting');
  expect(brief?.page).toBe('/consulting/');
  expect(brief?.message).toBe(message);
});
