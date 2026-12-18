import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { watchErrors } from './helpers';

/** Every ready Complex Numbers & Phasors lesson, read from the content tree so new topics are covered automatically. */
const UNITS = join(process.cwd(), 'content/courses/phasors/units');
const readyTopics = readdirSync(UNITS).flatMap((unit) =>
  readdirSync(join(UNITS, unit, 'lessons'))
    .filter((f) => f.endsWith('.mdx'))
    .map((f) => readFileSync(join(UNITS, unit, 'lessons', f), 'utf8'))
    .filter((src) => /^status: ready$/m.test(src))
    .map((src) => /^id: (\S+)$/m.exec(src)![1]!),
);
const unitIds = readdirSync(UNITS).map((u) => /^id: (\S+)$/m.exec(readFileSync(join(UNITS, u, 'unit.yaml'), 'utf8'))![1]!);

test('Complex Numbers & Phasors has all five units and every lesson ready', () => {
  expect(unitIds).toHaveLength(5);
  expect(readyTopics.length).toBeGreaterThanOrEqual(25);
});

test('every ready Complex Numbers & Phasors lesson renders its math, widgets, EE callout and reading list', async ({ page }) => {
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

test('every ready Complex Numbers & Phasors practice set opens on a problem with its walkthrough', async ({ page }) => {
  test.setTimeout(300_000);
  const errors = watchErrors(page);
  for (const id of readyTopics) {
    await page.goto(`/practice/${id}`);
    await expect(page.getByTestId('walkthrough'), id).toBeVisible();
    await expect(page.locator('.katex-error'), id).toHaveCount(0);
  }
  expect(errors).toEqual([]);
});

test('every Complex Numbers & Phasors unit review opens with a problem and walkthrough', async ({ page }) => {
  const errors = watchErrors(page);
  for (const id of unitIds) {
    await page.goto(`/mixed/unit/${id}`);
    await expect(page.getByTestId('walkthrough'), id).toBeVisible();
    await expect(page.locator('.katex-error'), id).toHaveCount(0);
  }
  expect(errors).toEqual([]);
});

test('the complex plane multiplies and adds the two numbers it starts with', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/topic/phasors.multiplication-geometry');
  const widget = page.locator('[data-widget="Complex plane"]');
  await expect(widget).toBeVisible();
  // z = 2 + j, w = 1 + 1.5j: z·w = 0.5 + 4j
  await expect(widget.getByText(/z · w = 0\.5 \+ 4j/)).toBeVisible();
  await widget.getByRole('radio', { name: 'z + w' }).click();
  await expect(widget.getByText(/z \+ w = 3 \+ 2\.5j/)).toBeVisible();
  expect(errors).toEqual([]);
});

test('the power triangle sizes the correction capacitor for a 6 + j8 ohm load', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/topic/phasors.power-factor-correction');
  const widget = page.locator('[data-widget="Power triangle"]').first();
  await expect(widget).toBeVisible();
  // 120 V rms across 6 + j8 ohm: P = 864 W, Q = 1152 var; pf 0.95 needs about 159.9 uF at 60 Hz
  await expect(widget.getByText(/A 159\.9 µF capacitor/)).toBeVisible();
  expect(errors).toEqual([]);
});
