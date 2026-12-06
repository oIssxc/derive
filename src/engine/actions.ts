/**
 * Pure state transitions. The UI calls these through the progress context,
 * which persists the returned records through the storage interface.
 */
import type { Catalog } from '@/content/catalog';
import type { Difficulty } from '@/content/schema';
import { scheduleCard } from './fsrs';
import { masteryDetail } from './mastery';
import { ratingsByTopic } from './states';
import { localDate, xpFor, XP_LESSON } from './xp';
import type { CardRecord, DayRecord, PracticeMode, ProgressSnapshot, RatingRecord, SelfRating, TopicRecord } from './types';

export interface RateInput {
  problemId: string;
  topicId: string;
  difficulty: Difficulty;
  rating: SelfRating;
  mode: PracticeMode;
  hintsUsed: number;
  stepsRevealed: number;
  now: number;
}

export interface RateResult {
  rating: RatingRecord;
  card: CardRecord;
  day: DayRecord;
  topic: TopicRecord | null;
  newlyMastered: boolean;
  xp: number;
}

export function rateProblem(catalog: Catalog, snapshot: ProgressSnapshot, input: RateInput): RateResult {
  const xp = xpFor(input.difficulty, input.rating, input.mode);
  const rating: RatingRecord = {
    problemId: input.problemId,
    topicId: input.topicId,
    difficulty: input.difficulty,
    rating: input.rating,
    mode: input.mode,
    at: input.now,
    hintsUsed: input.hintsUsed,
    stepsRevealed: input.stepsRevealed,
    xp,
  };
  const card = scheduleCard(snapshot.cards.get(input.problemId), input.problemId, input.topicId, input.difficulty, input.rating, input.now);
  const date = localDate(input.now);
  const day: DayRecord = { date, xp: (snapshot.days.get(date)?.xp ?? 0) + xp };

  let topic: TopicRecord | null = null;
  let newlyMastered = false;
  const t = catalog.topicsById.get(input.topicId);
  const rec = snapshot.topics.get(input.topicId);
  if (t && !rec?.masteredAt) {
    const ratings = [...(ratingsByTopic(snapshot.ratings).get(input.topicId) ?? []), rating];
    const avail = new Set(([1, 2, 3] as const).filter((d) => t.byDifficulty[d] > 0));
    if (masteryDetail(ratings, snapshot.settings.mastery, avail).mastered) {
      topic = { ...(rec ?? { topicId: input.topicId }), masteredAt: input.now };
      newlyMastered = true;
    }
  }
  return { rating, card, day, topic, newlyMastered, xp };
}

export function completeLesson(snapshot: ProgressSnapshot, topicId: string, now: number): { topic: TopicRecord; day: DayRecord | null } {
  const rec = snapshot.topics.get(topicId) ?? { topicId };
  if (rec.lessonCompletedAt) return { topic: rec, day: null };
  const date = localDate(now);
  return {
    topic: { ...rec, lessonCompletedAt: now },
    day: { date, xp: (snapshot.days.get(date)?.xp ?? 0) + XP_LESSON },
  };
}

export function setSkipped(snapshot: ProgressSnapshot, topicId: string, skipped: boolean, now: number): TopicRecord {
  const rec = snapshot.topics.get(topicId) ?? { topicId };
  return { ...rec, skippedAt: skipped ? now : undefined };
}

export function setInClass(snapshot: ProgressSnapshot, topicId: string, inClass: boolean): TopicRecord {
  const rec = snapshot.topics.get(topicId) ?? { topicId };
  return { ...rec, inClass };
}
