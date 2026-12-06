import type { Catalog } from '@/content/catalog';
import { rateProblem } from '@/engine/actions';
import { emptySnapshot, type ProgressSnapshot, type SelfRating } from '@/engine/types';
import type { Difficulty } from '@/content/schema';

export const DAY = 24 * 60 * 60 * 1000;
export const T0 = new Date(2026, 11, 1, 9, 0, 0).getTime(); // 1 Dec 2026, 09:00 local

/** Apply a rating to a snapshot in place (what the progress context does after persisting). */
export function rate(catalog: Catalog, s: ProgressSnapshot, problemId: string, rating: SelfRating, now: number, mode: 'practice' | 'review' | 'mixed' = 'practice') {
  const topicId = problemId.split('.').slice(0, 2).join('.');
  const t = catalog.topicsById.get(topicId)!;
  const idx = t.problemIds.indexOf(problemId);
  if (idx < 0) throw new Error(`unknown problem ${problemId}`);
  const difficulty = difficultyOf(catalog, problemId);
  const r = rateProblem(catalog, s, { problemId, topicId, difficulty, rating, mode, hintsUsed: 0, stepsRevealed: 0, now });
  s.ratings.push(r.rating);
  s.cards.set(problemId, r.card);
  s.days.set(r.day.date, r.day);
  if (r.topic) s.topics.set(topicId, r.topic);
  return r;
}

/** Fixture problem ids are p01..p10 with 3 easy, 4 medium, 3 hard. */
export function difficultyOf(_catalog: Catalog, problemId: string): Difficulty {
  const n = Number(problemId.slice(-2));
  return n <= 3 ? 1 : n <= 7 ? 2 : 3;
}

/** Master a topic the honest way: Got it on p01, p04, p08 (one per difficulty). */
export function master(catalog: Catalog, s: ProgressSnapshot, topicId: string, now: number) {
  for (const p of ['p01', 'p04', 'p08']) rate(catalog, s, `${topicId}.${p}`, 'got-it', now);
}

export function fresh(): ProgressSnapshot {
  return emptySnapshot();
}
