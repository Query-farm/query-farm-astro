import { test, expect } from '@playwright/test';

test('public pages and SDK docs share the same header and active-section behavior', async ({ page }) => {
  let baseline: unknown;
  for (const [path, active] of [
    ['/', null], ['/products/', 'Products'], ['/products/orchard/', 'Orchard'],
    ['/blog/', 'Blog'], ['/consulting/', 'Engineering'], ['/tutorials/', 'Tutorials'],
    ['/enterprise/', 'Enterprise'], ['/enterprise/implementation/', 'Enterprise'],
    ['/vgi/', 'Products'], ['/vgi/docs/python/', 'Products'],
    ['/products/haybarn/functions/', 'Products'],
  ]) {
    await page.goto(path!);
    await page.evaluate(() => document.fonts.ready);
    const header = page.locator('.qf-site-header');
    await expect(header).toHaveCount(1);
    await expect(header.getByRole('link', { name: 'Talk with us', exact: true })).toBeVisible();
    const metrics = await header.evaluate(element => {
      const nav = element.querySelector('nav')!;
      const brand = element.querySelector('.qf-wordmark')!;
      return {
        height: element.getBoundingClientRect().height,
        width: nav.getBoundingClientRect().width,
        left: nav.getBoundingClientRect().left,
        background: getComputedStyle(element).backgroundColor,
        font: getComputedStyle(brand).fontSize,
        links: Array.from(element.querySelectorAll('.qf-primary-link')).map(a => a.textContent),
      };
    });
    baseline ??= metrics;
    expect(metrics, path!).toEqual(baseline);
    const current = header.locator('.qf-primary-link[aria-current="page"]');
    if (active) await expect(current).toHaveText([active]);
    else await expect(current).toHaveCount(0);
  }
});

test('Products opens by pointer and keyboard, closes on Escape and outside click', async ({ page }) => {
  await page.goto('/products/orchard/');
  const toggle = page.getByRole('button', { name: 'Browse products', exact: true });
  const panel = page.locator('#site-products-panel');
  await toggle.click();
  await expect(panel).toBeVisible();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(panel.getByRole('link', { name: /Grainlift/ })).not.toContainText('Preview');
  await expect(panel.getByRole('link', { name: /Rowfence/ })).not.toContainText('Preview');
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await expect(toggle).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(panel.getByRole('link').first()).toBeFocused();
  await page.mouse.click(20, 150);
  await expect(panel).toBeHidden();
  await page.locator('.qf-primary-link').first().hover();
  await expect(panel).toBeVisible();
  await page.mouse.move(20, 150);
  await expect(panel).toBeHidden();
});

test('mobile menu contains focus, links to the product overview, and restores the page', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/blog/');
  const trigger = page.getByRole('button', { name: 'Open site menu' });
  const dialog = page.getByRole('dialog', { name: 'Query.Farm', exact: true });
  await trigger.click();
  await expect(dialog).toBeVisible();
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  await expect(dialog.getByRole('button', { name: 'Close site menu' })).toBeFocused();
  await expect(dialog.getByRole('link', { name: 'Products', exact: true })).toHaveAttribute('href', '/products/');
  await dialog.getByRole('button', { name: 'Browse products' }).click();
  await expect(dialog.getByRole('link', { name: 'Grainlift', exact: true })).toBeVisible();
  await dialog.getByRole('link', { name: 'Talk with us', exact: true }).focus();
  await page.keyboard.press('Tab');
  expect(await page.evaluate(() => document.querySelector('#mobile-menu')!.contains(document.activeElement))).toBe(true);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  expect(await page.evaluate(() => document.body.style.overflow)).not.toBe('hidden');
  await trigger.click();
  await page.setViewportSize({ width: 1440, height: 1000 });
  await expect(dialog).toBeHidden();
  expect(await page.evaluate(() => document.body.style.overflow)).not.toBe('hidden');
});

test('search opens across layouts and returns focus to its trigger', async ({ page }) => {
  for (const path of ['/products/', '/products/orchard/', '/blog/', '/vgi/docs/python/']) {
    await page.goto(path);
    await page.locator('#site-search-open').click();
    await expect(page.locator('#site-search-input')).toBeFocused();
    const bounds = await page.locator('#site-search-modal').boundingBox();
    expect(bounds!.height).toBeGreaterThan(800);
    await page.keyboard.press('Escape');
    await expect(page.locator('#site-search-modal')).toBeHidden();
    await expect(page.locator('#site-search-open')).toBeFocused();
  }
});

test('navigation fits narrow, tablet, and desktop viewports', async ({ page }) => {
  for (const path of ['/products/', '/products/orchard/', '/blog/', '/vgi/docs/python/']) {
    await page.goto(path);
    for (const width of [320, 390, 768, 1024, 1199, 1200, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await expect(page.locator('.qf-site-header')).toHaveCSS('height', width < 768 ? '76px' : '84px');
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      const layout = await page.locator('.qf-site-nav').evaluate(element => {
        const brand = element.querySelector('.qf-site-brand')!.getBoundingClientRect();
        const actions = element.querySelector('.qf-nav-actions')!.getBoundingClientRect();
        return { width: element.clientWidth, scroll: element.scrollWidth, overlap: brand.right > actions.left };
      });
      expect(layout.scroll, `${path} at ${width}`).toBeLessThanOrEqual(layout.width + 1);
      expect(layout.overlap, `${path} at ${width}`).toBe(false);
      const header = await page.locator('.qf-site-header').boundingBox();
      expect(header!.height).toBe(width < 768 ? 76 : 84);
      await expect(page.locator('#mobile-menu-button')).toBeVisible({ visible: width < 1200 });
    }
  }
});

test('documentation retains its dark theme and separate mobile SDK menu', async ({ page }) => {
  await page.goto('/vgi/docs/python/');
  await page.locator('.qf-nav-tools select').selectOption('dark');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('button', { name: 'Browse products', exact: true }).click();
  await expect(page.locator('#site-products-panel')).toBeVisible();
  const colors = await page.locator('.qf-products-panel__surface').evaluate(element => ({
    background: getComputedStyle(element).backgroundColor, color: getComputedStyle(element).color,
  }));
  expect(colors.background).not.toBe(colors.color);
  await page.keyboard.press('Escape');
  await page.setViewportSize({ width: 390, height: 844 });
  const docsToggle = page.getByRole('button', { name: 'Toggle documentation navigation' });
  await expect(page.locator('#starlight__sidebar')).toHaveCSS('display', 'none');
  await docsToggle.click();
  await expect(docsToggle).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#starlight__sidebar')).toBeVisible();
  await page.getByRole('button', { name: 'Open site menu' }).click();
  await expect(docsToggle).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('#mobile-menu')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#mobile-menu')).toBeHidden();
});
