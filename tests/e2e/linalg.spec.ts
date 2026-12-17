import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { watchErrors } from './helpers';

/** Every ready Linear Algebra lesson, read from the content tree so new topics are covered automatically. */
const UNITS = join(process.cwd(), 'content/courses/linalg/units');
const readyTopics = readdirSync(UNITS).flatMap((unit) =>
  readdirSync(join(UNITS, unit, 'lessons'))
    .filter((f) => f.endsWith('.mdx'))
    .map((f) => readFileSync(join(UNITS, unit, 'lessons', f), 'utf8'))
    .filter((src) => /^status: ready$/m.test(src))
    .map((src) => /^id: (\S+)$/m.exec(src)![1]!),
);
const unitIds = readdirSync(UNITS).map((u) => /^id: (\S+)$/m.exec(readFileSync(join(UNITS, u, 'unit.yaml'), 'utf8'))![1]!);

test('Linear Algebra has all eight units and every lesson ready', () => {
  expect(unitIds).toHaveLength(8);
  expect(readyTopics.length).toBeGreaterThanOrEqual(48);
});

test('every ready Linear Algebra lesson renders its math, widgets, EE callout and reading list', async ({ page }) => {
  test.setTimeout(300_000);
  const errors = watchErrors(page);
  for (const id of readyTopics) {
    await page.goto(`/topic/${id}`);
    await expect(page.getByTestId('lesson-body'), id).toBeVisible();
    await expect(page.locator('.katex-error'), id).toHaveCount(0);
    // widgets are lazy: give them a moment to mount before checking for failures
    await page.waitForTimeout(250);
    await expect(page.getByTestId('widget-error'), id).toHaveCount(0);
    await expect(page.locator('[data-callout="ee"]').first(), id).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Further reading' }), id).toBeVisible();
  }
  expect(errors).toEqual([]);
});

test('every ready Linear Algebra practice set opens on a problem with its walkthrough', async ({ page }) => {
  test.setTimeout(300_000);
  const errors = watchErrors(page);
  for (const id of readyTopics) {
    await page.goto(`/practice/${id}`);
    await expect(page.getByTestId('walkthrough'), id).toBeVisible();
    await expect(page.locator('.katex-error'), id).toHaveCount(0);
  }
  expect(errors).toEqual([]);
});

test('every Linear Algebra unit review opens with a problem and walkthrough', async ({ page }) => {
  const errors = watchErrors(page);
  for (const id of unitIds) {
    await page.goto(`/mixed/unit/${id}`);
    await expect(page.getByTestId('walkthrough'), id).toBeVisible();
    await expect(page.locator('.katex-error'), id).toHaveCount(0);
  }
  expect(errors).toEqual([]);
});

test('the row reducer finishes Gauss-Jordan elimination and reads off the solution', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/topic/linalg.row-reduction');
  const widget = page.locator('[data-widget="Row reducer"]');
  await expect(widget).toBeVisible();
  const next = widget.getByRole('button', { name: 'Do the next step for me' });
  for (let k = 0; k < 20 && (await next.isEnabled()); k++) await next.click();
  await expect(widget.getByText('reduced row echelon form ✓')).toBeVisible();
  await expect(widget.getByText(/Unique solution: x = 1, y = 2, z = 3/)).toBeVisible();
  expect(errors).toEqual([]);
});
