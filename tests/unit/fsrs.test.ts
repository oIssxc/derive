import { describe, expect, it } from 'vitest';
import { RATING_TO_GRADE, isDue, newCard, scheduleCard, toCard, fromCard } from '@/engine/fsrs';
import { Rating } from 'ts-fsrs';
import { DAY, T0 } from '../fixtures/progress';

describe('FSRS scheduling', () => {
  it('maps self-ratings to FSRS grades', () => {
    expect(RATING_TO_GRADE['got-it']).toBe(Rating.Good);
    expect(RATING_TO_GRADE.hints).toBe(Rating.Hard);
    expect(RATING_TO_GRADE.walkthrough).toBe(Rating.Again);
    expect(RATING_TO_GRADE.missed).toBe(Rating.Again);
  });

  it('a new card is never "due" until it has been reviewed', () => {
    const c = newCard('p', 't', 1, T0);
    expect(isDue(c, T0 + 365 * DAY)).toBe(false);
  });

  it('schedules a Got it further out than a miss', () => {
    const good = scheduleCard(undefined, 'p', 't', 2, 'got-it', T0);
    const missed = scheduleCard(undefined, 'p', 't', 2, 'missed', T0);
    expect(good.due).toBeGreaterThan(missed.due);
    expect(isDue(missed, T0 + DAY)).toBe(true);
    expect(isDue(good, T0)).toBe(false);
  });

  it('grows the interval with repeated successes', () => {
    let c = scheduleCard(undefined, 'p', 't', 2, 'got-it', T0);
    const gaps: number[] = [];
    let now = T0;
    for (let i = 0; i < 4; i++) {
      now = c.due;
      const next = scheduleCard(c, 'p', 't', 2, 'got-it', now);
      gaps.push(next.due - now);
      c = next;
    }
    for (let i = 1; i < gaps.length; i++) expect(gaps[i]!).toBeGreaterThan(gaps[i - 1]!);
  });

  it('counts a lapse after a miss on a learned card', () => {
    let c = scheduleCard(undefined, 'p', 't', 2, 'got-it', T0);
    c = scheduleCard(c, 'p', 't', 2, 'got-it', c.due);
    const lapsed = scheduleCard(c, 'p', 't', 2, 'missed', c.due);
    expect(lapsed.lapses).toBe(c.lapses + 1);
  });

  it('round-trips through the serialisable record', () => {
    const c = scheduleCard(undefined, 'p', 't', 3, 'hints', T0);
    expect(fromCard(toCard(c), 'p', 't', 3)).toEqual(c);
  });
});

describe('Daily Review cadence', () => {
  it('brings a miss back tomorrow and a first Got it in about two days', () => {
    const missed = scheduleCard(undefined, 'p', 't', 2, 'missed', T0);
    const good = scheduleCard(undefined, 'p', 't', 2, 'got-it', T0);
    expect(missed.due - T0).toBe(DAY);
    expect(good.due - T0).toBeGreaterThanOrEqual(2 * DAY);
  });
});
