import { describe, expect, it } from 'vitest';
import { lastNDays, localDate, streak, xpFor, xpToday, XP_LESSON } from '@/engine/xp';
import { completeLesson, rateProblem } from '@/engine/actions';
import type { DayRecord } from '@/engine/types';
import { makeCatalog } from '../fixtures/catalog';
import { DAY, T0, fresh, master } from '../fixtures/progress';

const days = (entries: [number, number][]): Map<string, DayRecord> =>
  new Map(entries.map(([offset, xp]) => [localDate(T0 - offset * DAY), { date: localDate(T0 - offset * DAY), xp }]));

describe('XP, daily goal and streak', () => {
  it('scales XP by difficulty, honesty and mode', () => {
    expect(xpFor(1, 'got-it', 'practice')).toBe(10);
    expect(xpFor(3, 'got-it', 'practice')).toBe(30);
    expect(xpFor(2, 'hints', 'practice')).toBe(15);
    expect(xpFor(2, 'missed', 'practice')).toBe(5); // honesty never earns zero
    expect(xpFor(2, 'got-it', 'review')).toBe(30);
    expect(xpFor(2, 'got-it', 'mixed')).toBe(25);
  });

  it('counts consecutive days that met the goal', () => {
    expect(streak(days([[0, 200], [1, 150], [2, 160], [4, 300]]), 150, T0)).toBe(3);
  });

  it('does not break the streak for an unfinished today', () => {
    expect(streak(days([[0, 20], [1, 150], [2, 160]]), 150, T0)).toBe(2);
    expect(streak(days([[0, 20], [2, 160]]), 150, T0)).toBe(0);
  });

  it('reports today and the last N days', () => {
    const d = days([[0, 40], [1, 150]]);
    expect(xpToday(d, T0)).toBe(40);
    const last = lastNDays(d, 3, T0);
    expect(last.map((x) => x.xp)).toEqual([0, 150, 40]);
  });

  it('awards XP once per completed lesson', () => {
    const s = fresh();
    const first = completeLesson(s, 'alg.basics', T0);
    expect(first.day!.xp).toBe(XP_LESSON);
    s.topics.set('alg.basics', first.topic);
    expect(completeLesson(s, 'alg.basics', T0 + 1).day).toBeNull();
  });

  it('rateProblem adds XP to today and reports the moment of mastery', () => {
    const catalog = makeCatalog();
    const s = fresh();
    master(catalog, s, 'alg.basics', T0 - 1000);
    expect(s.topics.get('alg.basics')!.masteredAt).toBeDefined();
    const r = rateProblem(catalog, fresh(), { problemId: 'alg.basics.p01', topicId: 'alg.basics', difficulty: 1, rating: 'got-it', mode: 'practice', hintsUsed: 0, stepsRevealed: 0, now: T0 });
    expect(r.xp).toBe(10);
    expect(r.day.xp).toBe(10);
    expect(r.newlyMastered).toBe(false);
  });
});
