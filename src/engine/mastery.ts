import type { Difficulty } from '@/content/schema';
import type { MasteryConfig, RatingRecord } from './types';

export interface MasteryDetail {
  score: number;
  needed: number;
  /** difficulties that still need a clean "Got it" */
  missingClean: Difficulty[];
  mastered: boolean;
  /** 0..1 progress toward mastery, for progress bars */
  progress: number;
  attempts: number;
}

/** Latest rating per problem for one topic's ratings. */
export function latestByProblem(ratings: readonly RatingRecord[]): Map<string, RatingRecord> {
  const out = new Map<string, RatingRecord>();
  for (const r of ratings) {
    const prev = out.get(r.problemId);
    if (!prev || prev.at <= r.at) out.set(r.problemId, r);
  }
  return out;
}

/**
 * Mastery from self-ratings. Each problem contributes its *latest* rating:
 * "Got it" = 1 point, "Got it with hints" = hintWeight, otherwise 0. A topic
 * is mastered at `minScore` points with a clean "Got it" at every difficulty
 * in `requireCleanAt` (difficulties the topic actually has problems at).
 */
export function masteryDetail(ratings: readonly RatingRecord[], cfg: MasteryConfig, availableDifficulties?: ReadonlySet<Difficulty>): MasteryDetail {
  const latest = latestByProblem(ratings);
  let score = 0;
  const clean = new Set<Difficulty>();
  for (const r of latest.values()) {
    if (r.rating === 'got-it') {
      score += 1;
      clean.add(r.difficulty);
    } else if (r.rating === 'hints') score += cfg.hintWeight;
  }
  const required = cfg.requireCleanAt.filter((d) => !availableDifficulties || availableDifficulties.has(d));
  const missingClean = required.filter((d) => !clean.has(d));
  const mastered = score >= cfg.minScore && missingClean.length === 0;
  const parts = cfg.minScore + required.length;
  const got = Math.min(score, cfg.minScore) + (required.length - missingClean.length);
  return {
    score,
    needed: cfg.minScore,
    missingClean,
    mastered,
    progress: parts === 0 ? 1 : Math.min(1, got / parts),
    attempts: ratings.length,
  };
}

/** True when recent ratings on a topic show repeated misses. */
export function needsRemediation(ratings: readonly RatingRecord[], cfg: MasteryConfig): boolean {
  const recent = [...ratings].sort((a, b) => a.at - b.at).slice(-cfg.remediationWindow);
  return recent.filter((r) => r.rating === 'missed').length >= cfg.remediationMisses;
}
