import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const consoleErrors = new WeakMap();

test.beforeEach(async ({ page }) => {
  const errors = [];
  consoleErrors.set(page, errors);
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.goto('/');
  await page.evaluate(async () => {
    localStorage.clear();
    await new Promise((resolve) => {
      const request = window.indexedDB.deleteDatabase('flowerindex');
      request.onsuccess = request.onerror = request.onblocked = () => resolve();
    });
  });
  await page.reload();
  await page.getByRole('button', { name: 'Open my index' }).click();
});

test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([]);
  expect(consoleErrors.get(page)).toEqual([]);
});

test('creates, edits, favorites, searches, and duplicates a flower', async ({ page }) => {
  await page.getByRole('button', { name: 'Open The Flower Index' }).click();
  await page.getByRole('button', { name: 'Plant a new flower' }).click();
  await page.locator('#fName').fill('Moonlace Bellrose');
  await page.locator('#fColors').fill('silver blue with violet tips');
  await page.locator('#fDesc').fill('Six pointed translucent petals surround a golden center.');
  await page.getByRole('button', { name: /Grow the illustration/ }).click();
  await expect(page.getByRole('heading', { name: /Moonlace Bellrose, illustrated/ })).toBeVisible();
  await page.getByRole('button', { name: 'Press into the book' }).click();
  await page.getByRole('button', { name: 'Open Moonlace Bellrose' }).click();
  await page.getByRole('button', { name: 'Add to favorites' }).click();
  await page.getByRole('button', { name: 'Duplicate' }).click();
  await expect(page.getByRole('heading', { name: 'Moonlace Bellrose Copy' })).toBeVisible();
  await page.getByRole('button', { name: /Back to the book/ }).click();
  await page.locator('#bookSearch').fill('copy');
  await expect(page.getByText('1 of 2 flowers')).toBeVisible();
});

test('autosaves and resumes a field-note draft', async ({ page }) => {
  await page.getByRole('button', { name: 'Open The Flower Index' }).click();
  await page.getByRole('button', { name: 'Plant a new flower' }).click();
  await page.locator('#fName').fill('Draft Bloom');
  await page.waitForTimeout(400);
  await page.reload();
  await page.getByRole('button', { name: 'Continue unfinished flower' }).click();
  await expect(page.locator('#fName')).toHaveValue('Draft Bloom');
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByRole('heading', { name: 'Discard this draft?' })).toBeVisible();
});

test('explores a world and cultivates a lineage-aware hybrid', async ({ page }) => {
  await page.evaluate(() => {
    const flowers = [
      {
        id: 'fl-moon',
        plate: 1,
        name: 'Moonlace Bell',
        colors: 'silver blue',
        description: 'Eight star petals gather moonlight.',
        region: 'Glasswater',
        biome: 'Mist fen',
        bloom: 'March and April',
        bloomMonths: [3, 4],
        pollinators: 'glass moths',
        ecologyRole: 'Night pollinator refuge',
        family: 'Astraceae',
        genus: 'Lunaflora',
      },
      {
        id: 'fl-ember',
        plate: 2,
        name: 'Ember Rose',
        colors: 'ember red',
        description: 'Layered cup petals shelter fire bees.',
        region: 'Glasswater',
        biome: 'Warm reedbank',
        bloom: 'June',
        bloomMonths: [6],
        pollinators: 'fire bees',
        ecologyRole: 'Riverbank stabilizer',
        family: 'Calycaceae imaginaria',
        genus: 'Igniflora',
      },
    ];
    localStorage.setItem(
      'flowerindex.v3',
      JSON.stringify({ version: 3, revision: 4, flowers, seenTutorial: true }),
    );
  });
  await page.reload();
  await page.getByRole('button', { name: 'Open The Flower Index' }).click();
  await page.getByRole('button', { name: 'Living index' }).click();
  await expect(page.getByRole('heading', { name: 'The First Garden' })).toBeVisible();
  await expect(page.locator('.world-metric').first()).toContainText('2specimens');
  await page.getByRole('button', { name: 'Calendar' }).click();
  await expect(page.getByRole('heading', { name: 'Bloom calendar' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Moonlace Bell' }).first()).toBeVisible();
  await page.getByRole('button', { name: 'Lineage' }).click();
  await page.getByRole('button', { name: 'Cultivate a hybrid' }).click();
  await page.locator('#crossParentA').selectOption('fl-moon');
  await page.locator('#crossParentB').selectOption('fl-ember');
  await page.locator('#crossName').fill('Aurora Glassrose');
  await page.getByRole('button', { name: 'Cultivate hybrid' }).click();
  await expect(page.getByRole('heading', { name: 'Aurora Glassrose' })).toBeVisible();
  await expect(page.locator('#detailLineage')).toContainText('Moonlace Bell and Ember Rose');
  await page.getByRole('button', { name: /Back to the Living Index/ }).click();
  await expect(page.getByRole('heading', { name: 'Lineage cabinet' })).toBeVisible();
});

test('the primary empty-book experience has no serious automated accessibility violations', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'Open The Flower Index' }).click();
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  const serious = results.violations.filter((violation) =>
    ['serious', 'critical'].includes(violation.impact),
  );
  expect(serious).toEqual([]);
});

test('the generated standalone edition boots and opens the book', async ({ page }) => {
  await page.goto('/flowerindex.html');
  await page.getByRole('button', { name: 'Open The Flower Index' }).click();
  await expect(page.getByText('This page is empty')).toBeVisible();
});
