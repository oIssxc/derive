/**
 * Storage interface. The UI never talks to IndexedDB directly; it goes
 * through a ProgressStore, so a sync backend (e.g. Supabase) can be added
 * later by writing another implementation of this interface.
 */
import type { CardRecord, DayRecord, ProgressSnapshot, RatingRecord, Settings, TopicRecord } from '@/engine/types';

export interface ProgressWrite {
  ratings?: RatingRecord[];
  cards?: CardRecord[];
  topics?: TopicRecord[];
  days?: DayRecord[];
  settings?: Settings;
}

export interface BackupFile {
  app: 'derive';
  version: 1;
  exportedAt: string;
  ratings: RatingRecord[];
  cards: CardRecord[];
  topics: TopicRecord[];
  days: DayRecord[];
  settings: Settings;
}

export interface ProgressStore {
  /** Load everything (progress data is small: thousands of rows at most). */
  load(): Promise<ProgressSnapshot>;
  /** Apply a batch of writes atomically. */
  write(w: ProgressWrite): Promise<void>;
  exportBackup(): Promise<BackupFile>;
  /** Replace all progress with the backup's contents. */
  importBackup(b: BackupFile): Promise<void>;
  /** Delete all progress. */
  reset(): Promise<void>;
}
