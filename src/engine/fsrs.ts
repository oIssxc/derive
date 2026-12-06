/**
 * FSRS integration: self-ratings drive ts-fsrs scheduling, one card per problem.
 */
import { createEmptyCard, fsrs, generatorParameters, Rating, type Card, type Grade } from 'ts-fsrs';
import type { Difficulty } from '@/content/schema';
import type { CardRecord, SelfRating } from './types';

/**
 * No minute-level learning steps: Derive is a once-a-day Daily Review, not a
 * flashcard drill. A miss comes back tomorrow, a first "Got it" in ~2 days,
 * and intervals grow from there (90% target retention).
 */
const scheduler = fsrs(generatorParameters({ enable_fuzz: false, request_retention: 0.9, learning_steps: [], relearning_steps: [] }));

/**
 * Self-rating → FSRS grade.
 *  Got it → Good; with hints → Hard; walkthrough or missed → Again.
 */
export const RATING_TO_GRADE: Record<SelfRating, Grade> = {
  'got-it': Rating.Good,
  hints: Rating.Hard,
  walkthrough: Rating.Again,
  missed: Rating.Again,
};

export function toCard(r: CardRecord): Card {
  return {
    due: new Date(r.due),
    stability: r.stability,
    difficulty: r.difficulty,
    scheduled_days: r.scheduled_days,
    learning_steps: r.learning_steps,
    reps: r.reps,
    lapses: r.lapses,
    state: r.state,
    last_review: r.last_review !== undefined ? new Date(r.last_review) : undefined,
  } as Card;
}

export function fromCard(c: Card, problemId: string, topicId: string, difficultyLevel: Difficulty): CardRecord {
  return {
    problemId,
    topicId,
    difficultyLevel,
    due: c.due.getTime(),
    stability: c.stability,
    difficulty: c.difficulty,
    scheduled_days: c.scheduled_days,
    learning_steps: c.learning_steps,
    reps: c.reps,
    lapses: c.lapses,
    state: c.state,
    last_review: c.last_review ? c.last_review.getTime() : undefined,
  };
}

export function newCard(problemId: string, topicId: string, difficultyLevel: Difficulty, now: number): CardRecord {
  return fromCard(createEmptyCard(new Date(now)), problemId, topicId, difficultyLevel);
}

/** Schedule the next review of a problem after a self-rating. */
export function scheduleCard(prev: CardRecord | undefined, problemId: string, topicId: string, difficultyLevel: Difficulty, rating: SelfRating, now: number): CardRecord {
  const base = prev ? toCard(prev) : createEmptyCard(new Date(now));
  const { card } = scheduler.next(base, new Date(now), RATING_TO_GRADE[rating]);
  return fromCard(card, problemId, topicId, difficultyLevel);
}

export function isDue(card: CardRecord, now: number): boolean {
  return card.reps > 0 && card.due <= now;
}
