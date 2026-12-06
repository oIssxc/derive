import { expect, test } from '@playwright/test';
import { watchErrors } from './helpers';

test('mobile: the sidebar starts closed, opens from the menu, and closes on navigation', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const nav = page.getByRole('complementary', { name: 'Main navigation' });
  await expect(page.getByRole('button', { name: 'Open menu' })).toBeVisible();
  await expect(nav).not.toBeInViewport();
  await page.getByRole('button', { name: 'Open menu' }).click();
  await expect(nav).toBeInViewport();
  await nav.getByRole('link', { name: /Settings/ }).click();
  await expect(page).toHaveURL(/\/settings$/);
  await expect(nav).not.toBeInViewport();
});

test('wide math scrolls horizontally instead of shrinking', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/topic/calc2.tables-cas');
  const display = page.locator('.katex-display').first();
  await expect(display).toBeVisible();
  const overflow = await page.locator('.katex-display').evaluateAll((els) => els.map((e) => getComputedStyle(e).overflowX));
  expect(overflow.every((o) => o === 'auto' || o === 'scroll')).toBe(true);
  // the page itself never scrolls sideways
  const pageOverflows = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  expect(pageOverflows).toBe(false);
});

test('every Integration Techniques lesson renders without errors', async ({ page }) => {
  const errors = watchErrors(page);
  const slugs = ['u-sub-review', 'ibp', 'trig-integrals', 'trig-substitution', 'partial-fractions', 'completing-square', 'integration-strategy', 'tables-cas', 'approximate-integration', 'improper-integrals', 'improper-comparison'];
  for (const s of slugs) {
    await page.goto(`/topic/calc2.${s}`);
    await expect(page.getByTestId('lesson-body')).toBeVisible();
    await expect(page.locator('.katex-error')).toHaveCount(0);
    await expect(page.getByTestId('widget-error')).toHaveCount(0);
  }
  expect(errors).toEqual([]);
});

test('skill tree, search, formula sheet and course pages load', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/tree');
  await expect(page.locator('.react-flow__node').first()).toBeVisible();
  await page.goto('/search?q=partial');
  await expect(page.getByText(/Partial fractions/).first()).toBeVisible();
  await page.goto('/formulas/calc2');
  await expect(page.locator('.katex').first()).toBeVisible();
  await page.goto('/course/calc2');
  await expect(page.getByText('Integration techniques').first()).toBeVisible();
  await page.goto('/mixed/unit/calc2.integration-techniques');
  await expect(page.getByTestId('walkthrough')).toBeVisible();
  expect(errors).toEqual([]);
});
