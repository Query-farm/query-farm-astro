import { test, expect } from '@playwright/test';
import { readFileSync, readdirSync } from 'node:fs';
import { wasmVersion } from '../../src/haybarn-functions/data/haybarn-release.mjs';

const dataRoot = new URL('../../src/data/extensions/', import.meta.url);
const entries = readdirSync(dataRoot).flatMap(slug => {
  try {
    const metadata = JSON.parse(readFileSync(new URL(`${slug}/augment/metadata.json`, dataRoot), 'utf8'));
    return metadata.entryPage ? [{ slug, metadata }] : [];
  } catch {
    return [];
  }
});

test('extension search matches tasks, preserves the URL, and recovers from no results', async ({ page }) => {
  await page.goto('/products/extensions/');
  const totalExtensions = await page.locator('.ext-item').count();
  const search = page.locator('#ext-filter');
  await search.fill('fuzzy matching');
  await expect(page.locator('.ext-item:visible a[href*="rapidfuzz"]').first()).toBeVisible();
  await expect(page).toHaveURL(/q=fuzzy\+matching/);
  await page.reload();
  await expect(search).toHaveValue('fuzzy matching');
  await search.fill('no-such-extension-zzzz');
  await expect(page.locator('#ext-empty')).toBeVisible();
  await page.locator('#ext-reset').click();
  await expect(page.locator('.ext-item:visible')).toHaveCount(totalExtensions);
  await expect(page).not.toHaveURL(/[?&]q=/);
});

test('browser examples run DuckDB 2.0.1 docs, and each engine gets its own install source', async ({ page }) => {
  await page.goto('/products/extensions/rapidfuzz/');
  // The page has one panel per quick-start example; the first is the browser-runnable one.
  const example = page.locator('[data-entry-example-panel]').first();
  const native = example.locator('[role="tabpanel"][data-tab="v2.0"]');
  const haybarn = example.locator('[role="tabpanel"][data-tab="haybarn"]');
  const legacy = example.locator('[role="tabpanel"][data-tab="v1.5"]');
  await expect(native).toBeVisible();
  await expect(native).toContainText('CREATE EXTENSION REPOSITORY IF NOT EXISTS query.farm;');
  await expect(native).toContainText('INSTALL AND LOAD rapidfuzz FROM query.farm;');
  await expect(native).toContainText('WITH names');
  await expect(native.getByRole('button', { name: 'Run example in your browser' })).toBeVisible();
  await example.getByRole('tab', { name: 'Haybarn', exact: true }).click();
  await expect(haybarn).toBeVisible();
  await expect(haybarn).toContainText('INSTALL rapidfuzz FROM community;');
  await expect(haybarn).not.toContainText('CREATE EXTENSION REPOSITORY');
  await expect(haybarn).not.toContainText('duckdb-extensions.query.farm');
  await example.getByRole('tab', { name: 'DuckDB 1.5', exact: true }).click();
  await expect(legacy).toBeVisible();
  await expect(legacy).toContainText('INSTALL rapidfuzz FROM community;');
  await expect(legacy).not.toContainText('CREATE EXTENSION REPOSITORY');
  await expect(legacy.locator('.example-toolbar-run-button')).toHaveCount(0);
  await page.reload();
  await expect(legacy).toBeVisible();
});

test('VGI settings fit a small screen when web fonts are unavailable', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 844 });
  await page.route(/https:\/\/fonts\.(googleapis|gstatic)\.com\//, route => route.abort());
  await page.goto('/products/extensions/vgi/');
  await page.evaluate(async () => { await document.fonts.ready; });
  await expect(page.locator('#vgi_table_buffering code').filter({ hasText: /^PhysicalVgiTableBufferingFunction$/ })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(321);
});

test('all extension entry pages retain introductions, complete examples, and release-specific compatibility on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 844 });
  for (const { slug, metadata } of entries) {
    const compatibility = JSON.parse(readFileSync(new URL(`${slug}/generated/compatibility.json`, dataRoot), 'utf8'));
    await page.goto(`/products/extensions/${slug}/`);
    await page.evaluate(async () => { await document.fonts.ready; });
    await expect(page.locator('#overview .entry-note > p')).toHaveCount(metadata.entryPage.introduction.paragraphs.length);
    await expect(page.locator('[data-entry-example-panel]')).toHaveCount(metadata.quickStart.length);
    await expect(page.locator('#quick-start')).toContainText(new RegExp(`INSTALL(?: AND LOAD)? ${metadata.name}`));
    const native = compatibility.compatibilityReleases.find((release: any) => release.distribution === 'duckdb');
    await expect(page.locator('#compatibility').getByText(`DuckDB v${native.version}`, { exact: true })).toHaveCount(native.platforms.length ? 1 : 0);
    await expect(page.locator('#compatibility')).toContainText(`Browser examples use Haybarn-Wasm ${wasmVersion}`);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), slug).toBeLessThanOrEqual(321);
  }
});
