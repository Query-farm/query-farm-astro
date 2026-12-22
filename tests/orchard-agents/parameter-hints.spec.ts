import { expect, test } from '@playwright/test';

test('released FRED arguments show choices, empty strings and numeric bounds on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/products/orchard/connectors/fred/#obj-main-observations');
  const row = page.locator('#obj-main-observations');
  await expect(row).toHaveAttribute('open', '');
  await expect(row.locator('[data-argument="units"] [data-constraint="choices"] code')).toHaveText([
    "'lin'", "'chg'", "'ch1'", "'pch'", "'pc1'", "'pca'", "'cch'", "'cca'", "'log'",
  ]);
  const frequency = row.locator('[data-argument="frequency"]');
  await expect(frequency.locator('code').first()).toHaveText("''");
  await frequency.getByText('Show 5 more choices (17 total)', { exact: true }).click();
  await expect(frequency.getByText("'bwem'", { exact: true })).toBeVisible();
  await expect(row.locator('[data-argument="page_size"] [data-constraint="range"]')).toContainText('[1, 1000]');
  expect(await row.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
});

test('ECB identifier patterns are readable text', async ({ page }) => {
  await page.goto('/products/orchard/connectors/ecb/#obj-main-dimensions');
  const pattern = page.locator('#obj-main-dimensions [data-argument="flow"] [data-constraint="pattern"] code');
  await expect(pattern).toHaveText('^[A-Za-z0-9_][A-Za-z0-9_.-]{0,127}$');
});

test('ASN.1 overloads keep their own argument constraints', async ({ page }) => {
  await page.goto('/products/orchard/connectors/asn1/#obj-main-decode');
  const row = page.locator('#obj-main-decode');
  const overloads = row.locator('[data-overload]');
  await expect(overloads).toHaveCount(2);
  await expect(overloads.nth(0).locator('[data-argument="mode"]')).toHaveCount(0);
  await overloads.nth(1).locator('summary').first().click();
  await expect(overloads.nth(1).locator('[data-argument="mode"] [data-constraint="choices"] code')).toHaveText([
    "'auto'", "'struct'", "'json'", "'tlv'",
  ]);
});

test('large catalogs load styled constraints with their object fragment', async ({ page }) => {
  await page.goto('/products/orchard/connectors/cloudflare/#obj-access-updates');
  const choices = page.locator('#obj-access-updates [data-argument="request_method"] [data-constraint="choices"]');
  await expect(choices.locator('code')).toHaveText(["'DELETE'", "'PATCH'", "'POST'", "'PUT'", "''"]);
  await expect(choices.locator('.vchoices')).toHaveCSS('display', 'flex');
});

test('the largest catalogs fetch a schema\'s rows when a link or filter needs them', async ({ page }) => {
  await page.goto('/products/orchard/connectors/aws/');
  const tree = page.locator('[data-vtree]');
  await expect(tree.locator('details.vrow')).toHaveCount(0);

  await page.goto('/products/orchard/connectors/aws/#obj-ec2-describe_instances');
  const row = page.locator('#obj-ec2-describe_instances');
  await expect(row).toHaveAttribute('open', '');
  await expect(row.locator('.vactions')).toBeVisible();

  await tree.locator('[data-vtree-filter]').fill('describe_instances_health');
  await expect(tree.locator('[data-vtree-count]')).toHaveText(/^1 of \d+$/);
  await expect(page.locator('#obj-elasticbeanstalk-describe_instances_health')).toBeVisible();
  await expect(row).toBeHidden();
});
