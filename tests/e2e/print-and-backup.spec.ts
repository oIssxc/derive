import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { rateAndNext, skipAhead, T0, watchErrors } from './helpers';

test('print worksheet has problems, an answer key and full solutions', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/print/topic/calc2.partial-fractions');
  const sheet = page.getByTestId('worksheet');
  await expect(sheet).toBeVisible();
  const yaml = readFileSync('content/courses/calc2/units/01-integration-techniques/practice/partial-fractions.yaml', 'utf8');
  const problemCount = yaml.match(/^ {2}- id: /gm)!.length;
  await expect(page.getByTestId('worksheet-problem')).toHaveCount(problemCount);
  await expect(page.getByTestId('answer-key')).toBeVisible();
  await expect(page.getByTestId('full-solutions')).toBeVisible();
  await expect(sheet.locator('.katex-error')).toHaveCount(0);

  // toggles hide the key and solutions (for a clean practice sheet)
  await page.getByLabel('Answer key').uncheck();
  await page.getByLabel('Full solutions').uncheck();
  await expect(page.getByTestId('answer-key')).toHaveCount(0);
  await expect(page.getByTestId('full-solutions')).toHaveCount(0);

  // print media: the app chrome disappears, the sheet stays
  await page.emulateMedia({ media: 'print' });
  await expect(page.getByTestId('print-button')).toBeHidden();
  await expect(sheet).toBeVisible();

  // unit review worksheet
  await page.emulateMedia({ media: 'screen' });
  await page.goto('/print/unit/calc2.integration-techniques');
  await expect(page.getByTestId('worksheet-problem').first()).toBeVisible();
  expect(errors).toEqual([]);
});

test('backup export and import round-trips progress', async ({ page, browser }) => {
  await page.clock.install({ time: T0 });
  await skipAhead(page, 'calc1.u-substitution');
  await page.goto('/practice/calc2.u-sub-review');
  await expect(page.getByTestId('walkthrough')).toBeVisible();
  for (let i = 0; i < 3; i++) await rateAndNext(page, '1');

  await page.goto('/settings');
  const downloadPromise = page.waitForEvent('download');
  await page.getByTestId('export-backup').click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^derive-backup-\d{4}-\d{2}-\d{2}\.json$/);
  const path = await download.path();
  const backup = JSON.parse(readFileSync(path, 'utf8')) as { app: string; ratings: unknown[]; cards: unknown[] };
  expect(backup.app).toBe('derive');
  expect(backup.ratings).toHaveLength(3);
  await expect(page.getByTestId('backup-message')).toContainText('Exported 3 ratings');

  // A brand-new browser profile starts empty, then imports the file
  const ctx = await browser.newContext();
  const fresh = await ctx.newPage();
  await fresh.goto('/settings');
  await fresh.getByTestId('import-file').setInputFiles(path);
  await expect(fresh.getByTestId('backup-message')).toContainText('Restored progress');
  await fresh.goto('/topic/calc2.u-sub-review');
  await expect(fresh.getByText('In progress').first()).toBeVisible();

  // A file that is not a backup is rejected with a readable message
  await fresh.goto('/settings');
  await fresh.getByTestId('import-file').setInputFiles({ name: 'nope.json', mimeType: 'application/json', buffer: Buffer.from('{"hello":1}') });
  await expect(fresh.getByTestId('backup-message')).toContainText('Not a valid Derive backup');
  await ctx.close();
});
