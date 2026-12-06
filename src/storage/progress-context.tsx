/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Catalog } from '@/content/catalog';
import { completeLesson, rateProblem, setInClass, setSkipped, type RateInput, type RateResult } from '@/engine/actions';
import { computeTopicStates, type TopicStatusInfo } from '@/engine/states';
import { suggestRemediation, type RemediationSuggestion } from '@/engine/remediation';
import { emptySnapshot, type ProgressSnapshot, type Settings } from '@/engine/types';
import { parseBackup } from './backup';
import type { BackupFile, ProgressStore, ProgressWrite } from './types';

export interface ProgressApi {
  ready: boolean;
  snapshot: ProgressSnapshot;
  states: Map<string, TopicStatusInfo>;
  now: number;
  catalog: Catalog;
  rate(input: Omit<RateInput, 'now'>): Promise<RateResult & { remediation: RemediationSuggestion | null }>;
  completeLesson(topicId: string): Promise<void>;
  setSkipped(topicId: string, skipped: boolean): Promise<void>;
  setInClass(topicId: string, inClass: boolean): Promise<void>;
  updateSettings(s: Settings): Promise<void>;
  exportBackup(): Promise<BackupFile>;
  importBackup(json: unknown): Promise<void>;
  reset(): Promise<void>;
}

const Ctx = createContext<ProgressApi | null>(null);

interface Props {
  store: ProgressStore;
  catalog: Catalog;
  children: ReactNode;
  /** Clock override for tests. */
  clock?: () => number;
}

function applyWrite(s: ProgressSnapshot, w: ProgressWrite): ProgressSnapshot {
  const next: ProgressSnapshot = {
    ratings: w.ratings?.length ? [...s.ratings, ...w.ratings] : s.ratings,
    cards: s.cards,
    topics: s.topics,
    days: s.days,
    settings: w.settings ?? s.settings,
  };
  if (w.cards?.length) {
    next.cards = new Map(s.cards);
    for (const c of w.cards) next.cards.set(c.problemId, c);
  }
  if (w.topics?.length) {
    next.topics = new Map(s.topics);
    for (const t of w.topics) next.topics.set(t.topicId, t);
  }
  if (w.days?.length) {
    next.days = new Map(s.days);
    for (const d of w.days) next.days.set(d.date, d);
  }
  return next;
}

export function ProgressProvider({ store, catalog, children, clock = Date.now }: Props) {
  const [snapshot, setSnapshot] = useState<ProgressSnapshot>(() => emptySnapshot());
  const [ready, setReady] = useState(false);
  const [now, setNow] = useState(() => clock());
  const snapRef = useRef(snapshot);
  snapRef.current = snapshot;

  useEffect(() => {
    let alive = true;
    store
      .load()
      .then((s) => {
        if (!alive) return;
        setSnapshot(s);
        setReady(true);
      })
      .catch((e: unknown) => {
        console.error('[derive] could not load progress', e);
        if (alive) setReady(true);
      });
    return () => {
      alive = false;
    };
  }, [store]);

  // keep "now" fresh so reviews become due without a reload
  useEffect(() => {
    const id = window.setInterval(() => setNow(clock()), 60_000);
    const onFocus = () => setNow(clock());
    window.addEventListener('focus', onFocus);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('focus', onFocus);
    };
  }, [clock]);

  const commit = useCallback(
    async (w: ProgressWrite) => {
      await store.write(w);
      setSnapshot((s) => applyWrite(s, w));
      snapRef.current = applyWrite(snapRef.current, w);
    },
    [store],
  );

  const states = useMemo(() => computeTopicStates(catalog, snapshot, now), [catalog, snapshot, now]);

  const api = useMemo<ProgressApi>(
    () => ({
      ready,
      snapshot,
      states,
      now,
      catalog,
      async rate(input) {
        const t = clock();
        const res = rateProblem(catalog, snapRef.current, { ...input, now: t });
        await commit({ ratings: [res.rating], cards: [res.card], days: [res.day], topics: res.topic ? [res.topic] : [] });
        setNow(t);
        const remediation = input.rating === 'missed' ? suggestRemediation(catalog, snapRef.current, input.topicId) : null;
        return { ...res, remediation };
      },
      async completeLesson(topicId) {
        const { topic, day } = completeLesson(snapRef.current, topicId, clock());
        await commit({ topics: [topic], days: day ? [day] : [] });
      },
      async setSkipped(topicId, skipped) {
        await commit({ topics: [setSkipped(snapRef.current, topicId, skipped, clock())] });
      },
      async setInClass(topicId, inClass) {
        await commit({ topics: [setInClass(snapRef.current, topicId, inClass)] });
      },
      async updateSettings(s) {
        await commit({ settings: s });
      },
      exportBackup: () => store.exportBackup(),
      async importBackup(json) {
        const b = parseBackup(json);
        await store.importBackup(b);
        setSnapshot(await store.load());
      },
      async reset() {
        await store.reset();
        setSnapshot(await store.load());
      },
    }),
    [ready, snapshot, states, now, catalog, commit, store, clock],
  );

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export function useProgress(): ProgressApi {
  const v = useContext(Ctx);
  if (!v) throw new Error('useProgress must be used inside <ProgressProvider>');
  return v;
}

export function useTopicStatus(topicId: string): TopicStatusInfo | undefined {
  return useProgress().states.get(topicId);
}
