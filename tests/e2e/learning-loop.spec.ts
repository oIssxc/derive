import { expect, test } from '@playwright/test';
import { DAY, T0, rateAndNext, skipAhead, watchErrors } from './helpers';

const TOPIC = 'calc2.u-sub-review';

test('lesson → practice with walkthrough → rate → mastered → shows up in review later', async ({ page }) => {
  const errors = watchErrors(page);
  await page.clock.install({ time: T0 });
  await skipAhead(page, 'calc1.u-substitution');

  // 1. Lesson
  await page.goto(`/topic/${TOPIC}`);
  await expect(page.getByRole('heading', { level: 1 })).toContainText(/substitution/i);
  await expect(page.getByTestId('lesson-body')).toBeVisible();
  await expect(page.getByTestId('lesson-body').locator('.katex').first()).toBeVisible();
  await page.getByTestId('complete-lesson').click();
  await expect(page.getByText(/In progress/).first()).toBeVisible();

  // 2. Practice, using the walkthrough on the first problem
  await page.getByTestId('start-practice').click();
  await expect(page.getByTestId('walkthrough')).toBeVisible();
  await page.keyboard.press('h');
  await expect(page.getByTestId('hint')).toHaveCount(1);
  await page.getByRole('button', { name: /Walk me through it/ }).click();
  await expect(page.getByTestId('step')).toHaveCount(1);
  await page.keyboard.press('Space');
  await expect(page.getByTestId('step')).toHaveCount(2);
  await page.getByRole('button', { name: /Show full solution/ }).click();
  await expect(page.getByTestId('final-answer')).toBeVisible();
  await expect(page.getByTestId('common-mistakes')).toBeVisible();
  expect(await rateAndNext(page, '3')).toBe(false); // needed the walkthrough

  // 3. Rate "Got it" until the topic is mastered (needs clean Got it at medium + hard)
  let mastered = false;
  for (let i = 0; i < 12 && !mastered; i++) mastered = await rateAndNext(page, '1');
  expect(mastered).toBe(true);

  await page.goto(`/topic/${TOPIC}`);
  await expect(page.getByText('Mastered').first()).toBeVisible();

  // 4. Nothing is due today…
  await page.goto('/review');
  await expect(page.getByTestId('review-empty')).toBeVisible();

  // 5. …but a few days later the problems come back, interleaved, with the topic hidden
  await page.clock.setSystemTime(T0 + 3 * DAY);
  await page.reload();
  await expect(page.getByTestId('walkthrough')).toBeVisible();
  await expect(page.getByText(/identify the technique/)).toBeVisible();
  await page.goto(`/topic/${TOPIC}`);
  await expect(page.getByText('Review due').first()).toBeVisible();

  expect(errors).toEqual([]);
});

test('repeated misses point to a weaker prerequisite', async ({ page }) => {
  await page.clock.install({ time: T0 });
  await page.goto('/practice/calc2.ibp');
  // Practice pages are reachable even for locked topics (the lock is advice, not a wall).
  await expect(page.getByTestId('walkthrough')).toBeVisible();
  await page.keyboard.press('4');
  await page.getByRole('button', { name: /Next problem/ }).click();
  await page.keyboard.press('4');
  await expect(page.getByTestId('remediation')).toBeVisible();
  await expect(page.getByTestId('remediation')).toContainText(/Shore up/);
});
