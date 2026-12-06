import type { Difficulty } from '@/content/schema';

/** The four self-ratings, in the order they appear on screen (keys 1–4). */
export const SELF_RATINGS = ['got-it', 'hints', 'walkthrough', 'missed'] as const;
export type SelfRating = (typeof SELF_RATINGS)[number];

export const SELF_RATING_LABELS: Record<SelfRating, string> = {
  'got-it': 'Got it',
  hints: 'Got it with hints',
  walkthrough: 'Needed the walkthrough',
  missed: 'Missed it',
};

export type PracticeMode = 'practice' | 'review' | 'mixed';

export interface RatingRecord {
  id?: number;
  problemId: string;
  topicId: string;
  difficulty: Difficulty;
  rating: SelfRating;
  mode: PracticeMode;
  /** epoch ms */
  at: number;
  /** hints revealed and walkthrough steps revealed before rating */
  hintsUsed: number;
  stepsRevealed: number;
  xp: number;
}

/** A serialisable FSRS card (dates as epoch ms). */
export interface CardRecord {
  problemId: string;
  topicId: string;
  difficultyLevel: Difficulty;
  due: number;
  stability: number;
  difficulty: number;
  scheduled_days: number;
  learning_steps: number;
  reps: number;
  lapses: number;
  state: number;
  last_review?: number | undefined;
}

export interface TopicRecord {
  topicId: string;
  lessonCompletedAt?: number | undefined;
  masteredAt?: number | undefined;
  /** "Skip ahead / I already know this" */
  skippedAt?: number | undefined;
  /** "Study alongside class": my class is covering this now */
  inClass?: boolean | undefined;
}

export interface DayRecord {
  /** local date YYYY-MM-DD */
  date: string;
  xp: number;
}

export interface MasteryConfig {
  /** Points needed: latest rating per problem, "Got it" = 1, "with hints" = hintWeight. */
  minScore: number;
  hintWeight: number;
  /** Each listed difficulty needs at least one clean "Got it". */
  requireCleanAt: Difficulty[];
  /** Remediation: this many "Missed it" within the last `remediationWindow` ratings on a topic. */
  remediationMisses: number;
  remediationWindow: number;
}

export interface Settings {
  dailyGoal: number;
  mastery: MasteryConfig;
  /** Unlock everything (ignore prerequisites). */
  freeRoam: boolean;
}

export const DEFAULT_MASTERY: MasteryConfig = {
  minScore: 3,
  hintWeight: 0.5,
  requireCleanAt: [2, 3],
  remediationMisses: 2,
  remediationWindow: 4,
};

export const DEFAULT_SETTINGS: Settings = {
  dailyGoal: 150,
  mastery: DEFAULT_MASTERY,
  freeRoam: false,
};

/** Everything the engine needs to know about my progress. */
export interface ProgressSnapshot {
  ratings: RatingRecord[];
  cards: Map<string, CardRecord>;
  topics: Map<string, TopicRecord>;
  days: Map<string, DayRecord>;
  settings: Settings;
}

export function emptySnapshot(settings: Settings = DEFAULT_SETTINGS): ProgressSnapshot {
  return { ratings: [], cards: new Map(), topics: new Map(), days: new Map(), settings };
}

export type TopicState = 'planned' | 'locked' | 'available' | 'in-progress' | 'mastered' | 'review-due';

export const TOPIC_STATE_LABELS: Record<TopicState, string> = {
  planned: 'Coming soon',
  locked: 'Locked',
  available: 'Available',
  'in-progress': 'In progress',
  mastered: 'Mastered',
  'review-due': 'Review due',
};
