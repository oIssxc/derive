import { describe, expect, it } from 'vitest';
import { masteryDetail, needsRemediation, latestByProblem } from '@/engine/mastery';
import { DEFAULT_MASTERY, type RatingRecord, type SelfRating } from '@/engine/types';
import type { Difficulty } from '@/content/schema';

let clock = 0;
const r = (problemId: string, difficulty: Difficulty, rating: SelfRating): RatingRecord => ({
  problemId,
  topicId: 't.x',
  difficulty,
  rating,
  mode: 'practice',
  at: ++clock,
  hintsUsed: 0,
  stepsRevealed: 0,
  xp: 0,
});

describe('mastery', () => {
  it('needs the score and a clean Got it at difficulties 2 and 3', () => {
    const three = [r('p1', 1, 'got-it'), r('p2', 1, 'got-it'), r('p3', 1, 'got-it')];
    const d = masteryDetail(three, DEFAULT_MASTERY);
    expect(d.score).toBe(3);
    expect(d.mastered).toBe(false);
    expect(d.missingClean).toEqual([2, 3]);

    const ok = [r('p1', 1, 'got-it'), r('p4', 2, 'got-it'), r('p8', 3, 'got-it')];
    expect(masteryDetail(ok, DEFAULT_MASTERY).mastered).toBe(true);
  });

  it('counts "with hints" as half a point and walkthrough/missed as nothing', () => {
    const rs = [r('p4', 2, 'got-it'), r('p8', 3, 'got-it'), r('p1', 1, 'hints'), r('p2', 1, 'walkthrough'), r('p3', 1, 'missed')];
    const d = masteryDetail(rs, DEFAULT_MASTERY);
    expect(d.score).toBe(2.5);
    expect(d.mastered).toBe(false);
    expect(masteryDetail([...rs, r('p5', 2, 'hints')], DEFAULT_MASTERY).mastered).toBe(true);
  });

  it('uses only the latest rating of each problem', () => {
    const rs = [r('p4', 2, 'got-it'), r('p4', 2, 'missed')];
    expect(latestByProblem(rs).get('p4')!.rating).toBe('missed');
    expect(masteryDetail(rs, DEFAULT_MASTERY).score).toBe(0);
  });

  it('only requires clean ratings at difficulties the topic actually has', () => {
    const rs = [r('p1', 1, 'got-it'), r('p2', 1, 'got-it'), r('p4', 2, 'got-it')];
    expect(masteryDetail(rs, DEFAULT_MASTERY, new Set([1, 2])).mastered).toBe(true);
  });

  it('respects custom thresholds', () => {
    const cfg = { ...DEFAULT_MASTERY, minScore: 5, requireCleanAt: [] };
    const rs = ['a', 'b', 'c', 'd'].map((p) => r(p, 1, 'got-it'));
    expect(masteryDetail(rs, cfg).mastered).toBe(false);
    expect(masteryDetail([...rs, r('e', 1, 'got-it')], cfg).mastered).toBe(true);
  });

  it('reports progress between 0 and 1', () => {
    expect(masteryDetail([], DEFAULT_MASTERY).progress).toBe(0);
    const d = masteryDetail([r('p1', 1, 'got-it'), r('p4', 2, 'got-it'), r('p8', 3, 'got-it')], DEFAULT_MASTERY);
    expect(d.progress).toBe(1);
  });

  it('flags remediation after 2 misses in the last 4 ratings', () => {
    expect(needsRemediation([r('a', 1, 'missed'), r('b', 1, 'got-it'), r('c', 1, 'got-it')], DEFAULT_MASTERY)).toBe(false);
    expect(needsRemediation([r('a', 1, 'missed'), r('b', 1, 'got-it'), r('c', 1, 'missed')], DEFAULT_MASTERY)).toBe(true);
    const old = [r('a', 1, 'missed'), r('b', 1, 'missed'), ...['c', 'd', 'e', 'f'].map((p) => r(p, 1, 'got-it'))];
    expect(needsRemediation(old, DEFAULT_MASTERY)).toBe(false); // the misses fell out of the window
  });
});
