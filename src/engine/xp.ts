import type { Difficulty } from '@/content/schema';
import type { DayRecord, PracticeMode, SelfRating } from './types';

export const XP_BY_DIFFICULTY: Record<Difficulty, number> = { 1: 10, 2: 20, 3: 30 };
export const XP_RATING_MULTIPLIER: Record<SelfRating, number> = { 'got-it': 1, hints: 0.75, walkthrough: 0.5, missed: 0.25 };
export const XP_MODE_MULTIPLIER: Record<PracticeMode, number> = { practice: 1, mixed: 1.25, review: 1.5 };
export const XP_LESSON = 15;

/** XP for one rated problem: harder problems and reviews earn more; honesty is never punished to zero. */
export function xpFor(difficulty: Difficulty, rating: SelfRating, mode: PracticeMode): number {
  return Math.round(XP_BY_DIFFICULTY[difficulty] * XP_RATING_MULTIPLIER[rating] * XP_MODE_MULTIPLIER[mode]);
}

export function localDate(ms: number): string {
  const d = new Date(ms);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function prevDate(date: string): string {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  const dt = new Date(y, m - 1, d - 1, 12);
  return localDate(dt.getTime());
}

/**
 * Streak = consecutive days on which the daily goal was met. Today counts if
 * it is already met; an unfinished today does not break the streak.
 */
export function streak(days: Map<string, DayRecord>, goal: number, now: number): number {
  const met = (date: string) => (days.get(date)?.xp ?? 0) >= goal;
  let date = localDate(now);
  let n = 0;
  if (met(date)) n++;
  date = prevDate(date);
  while (met(date)) {
    n++;
    date = prevDate(date);
  }
  return n;
}

export function xpToday(days: Map<string, DayRecord>, now: number): number {
  return days.get(localDate(now))?.xp ?? 0;
}

export function lastNDays(days: Map<string, DayRecord>, n: number, now: number): DayRecord[] {
  const out: DayRecord[] = [];
  let date = localDate(now);
  for (let i = 0; i < n; i++) {
    out.unshift({ date, xp: days.get(date)?.xp ?? 0 });
    date = prevDate(date);
  }
  return out;
}
