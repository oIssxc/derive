import Dexie, { type Table } from 'dexie';
import { DEFAULT_SETTINGS, type CardRecord, type DayRecord, type ProgressSnapshot, type RatingRecord, type Settings, type TopicRecord } from '@/engine/types';
import { snapshotToBackup } from './backup';
import type { BackupFile, ProgressStore, ProgressWrite } from './types';

interface SettingsRow {
  key: 'settings';
  value: Settings;
}

class DeriveDB extends Dexie {
  ratings!: Table<RatingRecord, number>;
  cards!: Table<CardRecord, string>;
  topics!: Table<TopicRecord, string>;
  days!: Table<DayRecord, string>;
  settings!: Table<SettingsRow, string>;

  constructor(name: string) {
    super(name);
    this.version(1).stores({
      ratings: '++id, problemId, topicId, at',
      cards: 'problemId, topicId, due',
      topics: 'topicId',
      days: 'date',
      settings: 'key',
    });
  }
}

/** IndexedDB-backed progress store (works offline, survives reloads). */
export class DexieProgressStore implements ProgressStore {
  private db: DeriveDB;

  constructor(name = 'derive') {
    this.db = new DeriveDB(name);
  }

  async load(): Promise<ProgressSnapshot> {
    const [ratings, cards, topics, days, settings] = await Promise.all([
      this.db.ratings.orderBy('at').toArray(),
      this.db.cards.toArray(),
      this.db.topics.toArray(),
      this.db.days.toArray(),
      this.db.settings.get('settings'),
    ]);
    return {
      ratings,
      cards: new Map(cards.map((c) => [c.problemId, c])),
      topics: new Map(topics.map((t) => [t.topicId, t])),
      days: new Map(days.map((d) => [d.date, d])),
      settings: mergeSettings(settings?.value),
    };
  }

  async write(w: ProgressWrite): Promise<void> {
    await this.db.transaction('rw', [this.db.ratings, this.db.cards, this.db.topics, this.db.days, this.db.settings], async () => {
      if (w.ratings?.length) await this.db.ratings.bulkAdd(w.ratings.map(stripId));
      if (w.cards?.length) await this.db.cards.bulkPut(w.cards);
      if (w.topics?.length) await this.db.topics.bulkPut(w.topics);
      if (w.days?.length) await this.db.days.bulkPut(w.days);
      if (w.settings) await this.db.settings.put({ key: 'settings', value: w.settings });
    });
  }

  async exportBackup(): Promise<BackupFile> {
    return snapshotToBackup(await this.load());
  }

  async importBackup(b: BackupFile): Promise<void> {
    await this.db.transaction('rw', [this.db.ratings, this.db.cards, this.db.topics, this.db.days, this.db.settings], async () => {
      await Promise.all([this.db.ratings.clear(), this.db.cards.clear(), this.db.topics.clear(), this.db.days.clear(), this.db.settings.clear()]);
      await this.db.ratings.bulkAdd(b.ratings.map(stripId));
      await this.db.cards.bulkPut(b.cards);
      await this.db.topics.bulkPut(b.topics);
      await this.db.days.bulkPut(b.days);
      await this.db.settings.put({ key: 'settings', value: b.settings });
    });
  }

  async reset(): Promise<void> {
    await Promise.all([this.db.ratings.clear(), this.db.cards.clear(), this.db.topics.clear(), this.db.days.clear(), this.db.settings.clear()]);
  }
}

function stripId(r: RatingRecord): RatingRecord {
  const { id: _id, ...rest } = r;
  return rest;
}

export function mergeSettings(s: Partial<Settings> | undefined): Settings {
  return {
    ...DEFAULT_SETTINGS,
    ...(s ?? {}),
    mastery: { ...DEFAULT_SETTINGS.mastery, ...(s?.mastery ?? {}) },
  };
}
