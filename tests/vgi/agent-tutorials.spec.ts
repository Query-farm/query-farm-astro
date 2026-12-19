import { test, expect, type Page } from '@playwright/test';
import lessons from '../../src/data/agent-tutorials.json' with { type: 'json' };
import snapshots from '../../scripts/articles/agent-results.json' with { type: 'json' };

const slugs = Object.keys(lessons) as (keyof typeof lessons)[];

async function observeEvents(page: Page) {
  const events: unknown[] = [];
  await page.exposeFunction('captureTutorialEvent', (...args: unknown[]) => {
    if (['tutorial_copy', 'tutorial_download'].includes(String(args[1]))) events.push(args);
  });
  await page.addInitScript(() => Object.assign(window, { gtag: Reflect.get(window, 'captureTutorialEvent') }));
  return events;
}

test('the VGI guide and the tutorial filter link to the same six projects', async ({ page }) => {
  await page.goto('/vgi/build-with-an-agent/');
  const gallery = page.locator('#tutorials');
  await expect(gallery.getByRole('link')).toHaveCount(6);
  for (const slug of slugs) {
    const card = gallery.locator(`a[href="/tutorials/${slug}/"]`);
    await expect(card.locator('h3')).toHaveText(lessons[slug].title);
    await expect(card.locator('p')).toHaveText(lessons[slug].question);
  }
  await page.goto('/tutorials/?tool=agent-skills#tutorial-catalog');
  await expect(page.locator('[data-tutorial-card]:visible')).toHaveCount(6);
  for (const slug of slugs) {
    const card = page.locator(`[data-tutorial-card="${slug}"]`);
    await expect(card).toBeVisible();
    await expect(card.locator('h3')).toHaveText(lessons[slug].title);
  }
});

for (const slug of slugs) {
  test(`${slug} shows the query and rows from the clip and copies both inputs`, async ({ page }) => {
    const events = await observeEvents(page);
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: async (text: string) => { document.documentElement.dataset.copied = text; } },
      });
    });
    await page.goto(`/tutorials/${slug}/`, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('article h1')).toHaveText(lessons[slug].title);
    await expect(page.locator('article h1 + p')).toHaveText(lessons[slug].question);
    const demo = page.locator('.agent-demo');
    const lead = page.locator('.agent-walkthrough');
    await expect(lead).toContainText(lessons[slug].why);
    await expect(lead.locator('figcaption a')).toHaveAttribute('href', '#' + lessons[slug].start);
    await expect(page.locator('article h2#' + lessons[slug].start)).toHaveCount(1);
    await lead.locator('summary').click();
    await expect(lead.locator('pre')).toHaveText(lessons[slug].excerpt);
    const video = lead.locator('video');
    await expect(video).toHaveAttribute('poster', `/media/agent-tutorials/${slug}.jpg`);
    await expect(video).toHaveAttribute('controls', '');
    const clip = await page.request.get((await video.getAttribute('src'))!);
    expect(clip.ok()).toBeTruthy();
    expect((await clip.body()).subarray(4, 8).toString()).toBe('ftyp');

    const snapshot = snapshots[slug];
    await expect(page.locator('.qf-prose')).toContainText(snapshot.sql);
    const table = page.locator('[data-tutorial-result] table').filter({ hasText: snapshot.columns[0] });
    const expected = [snapshot.columns, ...snapshot.rows].map(row => row.map(value => String(value ?? 'NULL')));
    const results = await table.evaluateAll(tables => tables.map(table =>
      Array.from(table.querySelectorAll('tr'), tr =>
        Array.from(tr.querySelectorAll('td, th'), cell => cell.textContent?.trim()))));
    expect(results).toContainEqual(expected);

    await page.setViewportSize({ width: 320, height: 740 });
    for (const action of ['install', 'prompt']) {
      const panel = demo.locator(`[data-agent-copy="${action}"]`);
      const text = await panel.locator('[data-text]').textContent();
      expect(text).toContain(slug === 'duckdb-connectors-codex' ? 'orchard' : 'vgi-worker');
      await panel.getByRole('button').click();
      await expect(panel.getByRole('status')).toHaveText('Copied');
      expect(await page.locator('html').getAttribute('data-copied')).toBe(text);
    }
    await expect.poll(() => events).toEqual(['install', 'prompt'].map(action =>
      ['event', 'tutorial_copy', { post: slug, content_type: 'tutorial', example_id: 'agent_' + action }]));
    for (const width of [320, 1280]) {
      await page.setViewportSize({width, height:800});
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      expect(await demo.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    }
  });
}

test('a blocked clipboard leaves a usable prompt and recovery advice', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async () => { throw new Error('Permission denied'); } },
    });
  });
  const events = await observeEvents(page);
  await page.goto('/tutorials/duckdb-python-library/');
  const prompt = page.locator('[data-agent-copy="prompt"]');
  await prompt.getByRole('button').click();
  await expect(prompt.getByRole('status')).toContainText('copy it manually');
  await expect(prompt.locator('[data-text]')).toBeVisible();
  expect(events).toEqual([]);
});

test('reference projects are downloadable from the instructions', async ({ page }) => {
  const events = await observeEvents(page);
  for (const [slug, filename] of [
    ['duckdb-connectors-codex', 'festival.sql'],
    ['duckdb-api-claude-code', 'github-releases-worker.zip'],
    ['duckdb-business-rules', 'shipping-margin.zip'],
    ['duckdb-rust-table-function', 'parcel-run.zip'],
    ['duckdb-without-cpp', 'link-audit.zip'],
    ['duckdb-rust-table-function', 'zip-audit.zip'],
    ['duckdb-python-library', 'phones.py'],
  ]) {
    await page.goto(`/tutorials/${slug}/`, { waitUntil: 'domcontentloaded' });
    const link = page.locator(`article a[download="${filename}"]`);
    const href = await link.getAttribute('href');
    events.length = 0;
    await link.evaluate(node => node.addEventListener('click', event => event.preventDefault(), { once: true }));
    await link.click();
    await expect.poll(() => events).toEqual([['event', 'tutorial_download', {
      post: slug, content_type: 'tutorial', resource: filename === 'parcel-run.zip' ? 'agent_run' : 'reference',
    }]]);
    const response = await page.request.get(href!);
    expect(response.ok()).toBeTruthy();
    const bytes = await response.body();
    if (filename.endsWith('.zip')) expect(bytes.subarray(0, 2).toString()).toBe('PK');
    else expect(bytes.toString()).toContain(filename.endsWith('.sql') ? 'solve_assignment(' : 'class Phones(Worker)');
  }
});
