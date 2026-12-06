import { describe, expect, it, beforeEach } from 'vitest';
import { DexieProgressStore, mergeSettings } from '@/storage/dexie-store';
import { MemoryProgressStore } from '@/storage/memory-store';
import { backupFileName, parseBackup, snapshotToBackup } from '@/storage/backup';
import type { ProgressStore } from '@/storage/types';
import { DEFAULT_SETTINGS } from '@/engine/types';
import { makeCatalog } from '../fixtures/catalog';
import { T0, fresh, master } from '../fixtures/progress';

const catalog = makeCatalog();

function sampleWrite() {
  const s = fresh();
  master(catalog, s, 'alg.basics', T0);
  return { ratings: s.ratings, cards: [...s.cards.values()], topics: [...s.topics.values()], days: [...s.days.values()] };
}

let n = 0;
const stores: [string, () => ProgressStore][] = [
  ['Dexie (IndexedDB)', () => new DexieProgressStore(`derive-test-${++n}`)],
  ['memory', () => new MemoryProgressStore()],
];

describe.each(stores)('%s progress store', (_name, make) => {
  let store: ProgressStore;
  beforeEach(() => {
    store = make();
  });

  it('starts empty with default settings', async () => {
    const s = await store.load();
    expect(s.ratings).toEqual([]);
    expect(s.settings).toEqual(DEFAULT_SETTINGS);
  });

  it('persists writes', async () => {
    await store.write(sampleWrite());
    const s = await store.load();
    expect(s.ratings).toHaveLength(3);
    expect(s.cards.size).toBe(3);
    expect(s.topics.get('alg.basics')!.masteredAt).toBe(T0);
  });

  it('exports and re-imports a backup losslessly', async () => {
    await store.write({ ...sampleWrite(), settings: { ...DEFAULT_SETTINGS, dailyGoal: 222 } });
    const backup = await store.exportBackup();
    const json = JSON.parse(JSON.stringify(backup));
    const other = make();
    await other.importBackup(parseBackup(json));
    const a = await store.load();
    const b = await other.load();
    expect(b.ratings.map((r) => r.problemId)).toEqual(a.ratings.map((r) => r.problemId));
    expect([...b.cards.values()]).toEqual([...a.cards.values()]);
    expect(b.settings.dailyGoal).toBe(222);
  });

  it('import replaces existing progress', async () => {
    await store.write(sampleWrite());
    await store.importBackup(snapshotToBackup(fresh()));
    expect((await store.load()).ratings).toEqual([]);
  });

  it('reset clears everything', async () => {
    await store.write(sampleWrite());
    await store.reset();
    const s = await store.load();
    expect(s.ratings).toEqual([]);
    expect(s.days.size).toBe(0);
  });
});

describe('backup file', () => {
  it('rejects files that are not Derive backups, with a readable reason', () => {
    expect(() => parseBackup({ hello: 'world' })).toThrow(/Not a valid Derive backup/);
    expect(() => parseBackup({ ...snapshotToBackup(fresh()), version: 2 })).toThrow(/version/);
  });

  it('fills in default settings for older backups', () => {
    const { settings: _drop, ...rest } = snapshotToBackup(fresh());
    expect(parseBackup(rest).settings).toEqual(DEFAULT_SETTINGS);
  });

  it('names files by date', () => {
    expect(backupFileName(new Date('2026-12-06T12:00:00Z'))).toBe('derive-backup-2026-12-06.json');
  });

  it('merges partial stored settings with defaults', () => {
    expect(mergeSettings({ dailyGoal: 90 })).toMatchObject({ dailyGoal: 90, freeRoam: false, mastery: DEFAULT_SETTINGS.mastery });
  });
});
