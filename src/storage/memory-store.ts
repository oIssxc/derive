import { DEFAULT_SETTINGS, type ProgressSnapshot } from '@/engine/types';
import { snapshotToBackup } from './backup';
import type { BackupFile, ProgressStore, ProgressWrite } from './types';

/** In-memory store for tests and for environments without IndexedDB. */
export class MemoryProgressStore implements ProgressStore {
  private s: ProgressSnapshot = { ratings: [], cards: new Map(), topics: new Map(), days: new Map(), settings: DEFAULT_SETTINGS };
  private nextId = 1;

  async load(): Promise<ProgressSnapshot> {
    return {
      ratings: [...this.s.ratings],
      cards: new Map(this.s.cards),
      topics: new Map(this.s.topics),
      days: new Map(this.s.days),
      settings: this.s.settings,
    };
  }

  async write(w: ProgressWrite): Promise<void> {
    for (const r of w.ratings ?? []) this.s.ratings.push({ ...r, id: this.nextId++ });
    for (const c of w.cards ?? []) this.s.cards.set(c.problemId, c);
    for (const t of w.topics ?? []) this.s.topics.set(t.topicId, t);
    for (const d of w.days ?? []) this.s.days.set(d.date, d);
    if (w.settings) this.s.settings = w.settings;
  }

  async exportBackup(): Promise<BackupFile> {
    return snapshotToBackup(await this.load());
  }

  async importBackup(b: BackupFile): Promise<void> {
    this.s = {
      ratings: b.ratings.map((r) => ({ ...r })),
      cards: new Map(b.cards.map((c) => [c.problemId, c])),
      topics: new Map(b.topics.map((t) => [t.topicId, t])),
      days: new Map(b.days.map((d) => [d.date, d])),
      settings: b.settings,
    };
  }

  async reset(): Promise<void> {
    this.s = { ratings: [], cards: new Map(), topics: new Map(), days: new Map(), settings: DEFAULT_SETTINGS };
  }
}
