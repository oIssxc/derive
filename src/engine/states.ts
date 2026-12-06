import type { Catalog, Topic } from '@/content/catalog';
import type { Difficulty } from '@/content/schema';
import { isDue } from './fsrs';
import { masteryDetail, type MasteryDetail } from './mastery';
import type { ProgressSnapshot, RatingRecord, TopicState } from './types';

export interface TopicStatusInfo {
  state: TopicState;
  mastery: MasteryDetail;
  dueCount: number;
  /** prerequisites that are not yet satisfied */
  blockers: string[];
  skipped: boolean;
  inClass: boolean;
  lessonDone: boolean;
}

export function ratingsByTopic(ratings: readonly RatingRecord[]): Map<string, RatingRecord[]> {
  const out = new Map<string, RatingRecord[]>();
  for (const r of ratings) {
    const list = out.get(r.topicId);
    if (list) list.push(r);
    else out.set(r.topicId, [r]);
  }
  return out;
}

export function dueCardsByTopic(snapshot: ProgressSnapshot, now: number): Map<string, number> {
  const out = new Map<string, number>();
  for (const c of snapshot.cards.values()) if (isDue(c, now)) out.set(c.topicId, (out.get(c.topicId) ?? 0) + 1);
  return out;
}

function difficultiesOf(t: Topic): Set<Difficulty> {
  const s = new Set<Difficulty>();
  for (const d of [1, 2, 3] as const) if (t.byDifficulty[d] > 0) s.add(d);
  return s;
}

/**
 * Compute every topic's state:
 *   planned → (no content yet)
 *   locked → available → in progress → mastered → review due
 *
 * A topic unlocks when each prerequisite is mastered or skipped. Planned
 * prerequisites are transparent: they never block on their own (they have
 * nothing to master yet), but their own prerequisites still count. "Skip ahead"
 * marks a topic as known, which also satisfies it as a prerequisite.
 * Mastery is sticky: once reached it is recorded and only "review due" can
 * follow, driven by FSRS.
 */
export function computeTopicStates(catalog: Catalog, snapshot: ProgressSnapshot, now: number): Map<string, TopicStatusInfo> {
  const byTopic = ratingsByTopic(snapshot.ratings);
  const due = dueCardsByTopic(snapshot, now);
  const cfg = snapshot.settings.mastery;
  const out = new Map<string, TopicStatusInfo>();

  const isMastered = new Map<string, boolean>();
  const details = new Map<string, MasteryDetail>();
  for (const t of catalog.topics) {
    const rec = snapshot.topics.get(t.id);
    const d = masteryDetail(byTopic.get(t.id) ?? [], cfg, difficultiesOf(t));
    details.set(t.id, d);
    isMastered.set(t.id, Boolean(rec?.skippedAt) || Boolean(rec?.masteredAt) || (t.status === 'ready' && d.mastered));
  }

  // A planned prerequisite has nothing to master, so it is "transparent": it is
  // satisfied exactly when its own prerequisites are. Planned roots never block,
  // but a planned topic cannot be used to jump past unmastered ready topics.
  const memo = new Map<string, boolean>();
  const satisfied = (id: string, seen: Set<string> = new Set()): boolean => {
    const cached = memo.get(id);
    if (cached !== undefined) return cached;
    const t = catalog.topicsById.get(id);
    let ok: boolean;
    if (!t || seen.has(id)) ok = true;
    else if (t.status === 'planned') {
      seen.add(id);
      ok = t.prerequisites.every((p) => satisfied(p, seen));
    } else ok = isMastered.get(id) ?? false;
    memo.set(id, ok);
    return ok;
  };

  for (const t of catalog.topics) {
    const rec = snapshot.topics.get(t.id);
    const mastery = details.get(t.id)!;
    const blockers = t.prerequisites.filter((p) => !satisfied(p));
    const skipped = Boolean(rec?.skippedAt);
    const lessonDone = Boolean(rec?.lessonCompletedAt);
    const dueCount = due.get(t.id) ?? 0;
    let state: TopicState;
    if (t.status === 'planned') state = 'planned';
    else if (isMastered.get(t.id)) state = dueCount > 0 ? 'review-due' : 'mastered';
    else if (blockers.length > 0 && !snapshot.settings.freeRoam) state = 'locked';
    else if (lessonDone || mastery.attempts > 0) state = 'in-progress';
    else state = 'available';
    out.set(t.id, { state, mastery, dueCount, blockers, skipped, inClass: Boolean(rec?.inClass), lessonDone });
  }
  return out;
}

export interface CourseProgress {
  total: number;
  ready: number;
  mastered: number;
  inProgress: number;
  /** mastered / ready (0 when nothing is ready) */
  fraction: number;
}

export function courseProgress(catalog: Catalog, states: Map<string, TopicStatusInfo>, courseId: string): CourseProgress {
  const topics = catalog.topics.filter((t) => t.courseId === courseId);
  const ready = topics.filter((t) => t.status === 'ready');
  const mastered = ready.filter((t) => {
    const s = states.get(t.id)?.state;
    return s === 'mastered' || s === 'review-due';
  }).length;
  const inProgress = ready.filter((t) => states.get(t.id)?.state === 'in-progress').length;
  return { total: topics.length, ready: ready.length, mastered, inProgress, fraction: ready.length ? mastered / ready.length : 0 };
}

/** The next topics worth studying: in-progress first, then available, in learning order. */
export function nextUp(catalog: Catalog, states: Map<string, TopicStatusInfo>, limit = 4, filter?: (t: Topic) => boolean): Topic[] {
  const pick = (s: string) => catalog.topics.filter((t) => states.get(t.id)?.state === s && (!filter || filter(t)));
  return [...pick('in-progress'), ...pick('available')].slice(0, limit);
}
