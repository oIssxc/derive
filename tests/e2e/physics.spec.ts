import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { watchErrors } from './helpers';

/**
 * Every ready lesson, practice set and unit review in the physics courses, read from the
 * content tree so topics are covered as they are written. Physics lessons must also mount
 * their interactive widgets without errors.
 */
function course(id: string) {
  const units = join(process.cwd(), 'content/courses', id, 'units');
  if (!existsSync(units)) return { topics: [] as string[], unitsWithReview: [] as string[] };
  const folders = readdirSync(units);
  const topics = folders.flatMap((unit) =>
    readdirSync(join(units, unit, 'lessons'))
      .filter((f) => f.endsWith('.mdx'))
      .map((f) => readFileSync(join(units, unit, 'lessons', f), 'utf8'))
      .filter((src) => /^status: ready$/m.test(src))
      .map((src) => /^id: (\S+)$/m.exec(src)![1]!),
  );
  const unitsWithReview = folders
    .filter((u) => existsSync(join(units, u, 'review.yaml')))
    .map((u) => /^id: (\S+)$/m.exec(readFileSync(join(units, u, 'unit.yaml'), 'utf8'))![1]!);
  return { topics, unitsWithReview };
}

for (const id of ['physics1', 'physics2']) {
  const { topics, unitsWithReview } = course(id);

  test.describe(id, () => {
    test.skip(topics.length === 0, `${id} has no ready topics yet`);

    test(`every ready ${id} lesson renders math, widgets, EE callout and reading list`, async ({ page }) => {
      test.setTimeout(400_000);
      const errors = watchErrors(page);
      for (const t of topics) {
        await page.goto(`/topic/${t}`);
        await expect(page.getByTestId('lesson-body'), t).toBeVisible();
        await expect(page.locator('.katex-error'), t).toHaveCount(0);
        // lesson math is rendered by KaTeX in the browser (build/rehype-math-runtime.ts)
        await expect(page.locator('[data-testid="lesson-body"] .katex').first(), t).toBeVisible();
        await page.waitForTimeout(300);
        await expect(page.getByTestId('widget-error'), t).toHaveCount(0);
        await expect(page.locator('[data-callout="ee"]').first(), t).toBeVisible();
        await expect(page.getByRole('heading', { name: 'Further reading' }), t).toBeVisible();
      }
      expect(errors).toEqual([]);
    });

    test(`every ready ${id} practice set opens on a problem with its walkthrough`, async ({ page }) => {
      test.setTimeout(400_000);
      const errors = watchErrors(page);
      for (const t of topics) {
        await page.goto(`/practice/${t}`);
        await expect(page.getByTestId('walkthrough'), t).toBeVisible();
        await expect(page.locator('.katex-error'), t).toHaveCount(0);
      }
      expect(errors).toEqual([]);
    });

    test(`every ${id} unit review opens with a problem and walkthrough`, async ({ page }) => {
      const errors = watchErrors(page);
      for (const u of unitsWithReview) {
        await page.goto(`/mixed/unit/${u}`);
        await expect(page.getByTestId('walkthrough'), u).toBeVisible();
        await expect(page.locator('.katex-error'), u).toHaveCount(0);
      }
      expect(errors).toEqual([]);
    });
  });
}

test('Physics 1 is complete: 7 units, 43 ready topics, a review per unit', () => {
  const { topics, unitsWithReview } = course('physics1');
  expect(topics).toHaveLength(43);
  expect(unitsWithReview).toHaveLength(7);
});

test('Physics 2 is complete: 7 units, 39 ready topics, a review per unit', () => {
  const { topics, unitsWithReview } = course('physics2');
  expect(topics).toHaveLength(39);
  expect(unitsWithReview).toHaveLength(7);
});
