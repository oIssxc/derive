import { expect, type Page } from '@playwright/test';

export const T0 = new Date('2026-12-07T09:00:00').getTime();
export const DAY = 24 * 60 * 60 * 1000;

/** Fail the test on any uncaught page error or console error. */
export function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console: ${m.text()}`);
  });
  return errors;
}

/** Rate the current problem with a key (1-4), then advance. Returns whether the mastered banner appeared. */
export async function rateAndNext(page: Page, key: '1' | '2' | '3' | '4'): Promise<boolean> {
  await page.keyboard.press(key);
  const feedback = page.getByTestId('rating-feedback');
  await expect(feedback).toBeVisible();
  const mastered = await page.getByTestId('mastered-banner').isVisible();
  await page.getByRole('button', { name: /Next problem|Finish set/ }).click();
  return mastered;
}
