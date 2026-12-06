import { z } from 'zod';
import { DEFAULT_SETTINGS, SELF_RATINGS, type ProgressSnapshot } from '@/engine/types';
import type { BackupFile } from './types';

const difficulty = z.union([z.literal(1), z.literal(2), z.literal(3)]);

const backupSchema = z.object({
  app: z.literal('derive'),
  version: z.literal(1),
  exportedAt: z.string(),
  ratings: z.array(
    z.object({
      id: z.number().optional(),
      problemId: z.string(),
      topicId: z.string(),
      difficulty,
      rating: z.enum(SELF_RATINGS),
      mode: z.enum(['practice', 'review', 'mixed']),
      at: z.number(),
      hintsUsed: z.number(),
      stepsRevealed: z.number(),
      xp: z.number(),
    }),
  ),
  cards: z.array(
    z.object({
      problemId: z.string(),
      topicId: z.string(),
      difficultyLevel: difficulty,
      due: z.number(),
      stability: z.number(),
      difficulty: z.number(),
      scheduled_days: z.number(),
      learning_steps: z.number(),
      reps: z.number(),
      lapses: z.number(),
      state: z.number(),
      last_review: z.number().optional(),
    }),
  ),
  topics: z.array(
    z.object({
      topicId: z.string(),
      lessonCompletedAt: z.number().optional(),
      masteredAt: z.number().optional(),
      skippedAt: z.number().optional(),
      inClass: z.boolean().optional(),
    }),
  ),
  days: z.array(z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), xp: z.number() })),
  settings: z
    .object({
      dailyGoal: z.number().int().positive(),
      freeRoam: z.boolean(),
      mastery: z.object({
        minScore: z.number().positive(),
        hintWeight: z.number().min(0).max(1),
        requireCleanAt: z.array(difficulty),
        remediationMisses: z.number().int().positive(),
        remediationWindow: z.number().int().positive(),
      }),
    })
    .default(DEFAULT_SETTINGS),
});

export function parseBackup(json: unknown): BackupFile {
  const r = backupSchema.safeParse(json);
  if (!r.success) {
    const first = r.error.issues[0];
    throw new Error(`Not a valid Derive backup${first ? ` (${first.path.join('.')}: ${first.message})` : ''}`);
  }
  return r.data as BackupFile;
}

export function snapshotToBackup(s: ProgressSnapshot, now = new Date()): BackupFile {
  return {
    app: 'derive',
    version: 1,
    exportedAt: now.toISOString(),
    ratings: s.ratings,
    cards: [...s.cards.values()],
    topics: [...s.topics.values()],
    days: [...s.days.values()],
    settings: s.settings,
  };
}

export function backupFileName(now = new Date()): string {
  return `derive-backup-${now.toISOString().slice(0, 10)}.json`;
}
