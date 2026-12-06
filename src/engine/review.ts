import type { Catalog } from '@/content/catalog';
import { isDue } from './fsrs';
import type { CardRecord, ProgressSnapshot } from './types';

export interface ReviewItem {
  problemId: string;
  topicId: string;
  due: number;
}

/**
 * Daily Review: every FSRS-due problem, interleaved so consecutive problems
 * come from different topics (and, when possible, different courses). Topics
 * my class is covering right now go first in each round.
 */
export function buildDailyReview(catalog: Catalog, snapshot: ProgressSnapshot, now: number, limit = 30): ReviewItem[] {
  const due: CardRecord[] = [...snapshot.cards.values()].filter((c) => isDue(c, now) && catalog.topicsById.has(c.topicId));
  return interleave(catalog, snapshot, due, limit);
}

export function interleave(catalog: Catalog, snapshot: ProgressSnapshot, cards: CardRecord[], limit: number): ReviewItem[] {
  const groups = new Map<string, CardRecord[]>();
  for (const c of cards) {
    const g = groups.get(c.topicId);
    if (g) g.push(c);
    else groups.set(c.topicId, [c]);
  }
  for (const g of groups.values()) g.sort((a, b) => a.due - b.due);
  const order = (id: string) => {
    const t = catalog.topicsById.get(id)!;
    const course = catalog.coursesById.get(t.courseId);
    const inClass = snapshot.topics.get(id)?.inClass ? 0 : 1;
    return [inClass, course?.order ?? 0, t.index] as const;
  };
  const topicIds = [...groups.keys()].sort((a, b) => {
    const [ia, ca, xa] = order(a);
    const [ib, cb, xb] = order(b);
    return ia - ib || ca - cb || xa - xb;
  });
  // Round-robin, alternating courses inside each round when possible.
  const out: ReviewItem[] = [];
  let stalled = false;
  while (out.length < limit && topicIds.some((t) => groups.get(t)!.length)) {
    const before = out.length;
    const round = topicIds.filter((t) => groups.get(t)!.length);
    const byCourse = new Map<string, string[]>();
    for (const t of round) {
      const c = catalog.topicsById.get(t)!.courseId;
      byCourse.set(c, [...(byCourse.get(c) ?? []), t]);
    }
    const queues = [...byCourse.values()];
    let added = true;
    while (added) {
      added = false;
      for (const q of queues) {
        const t = q.shift();
        if (!t) continue;
        const card = groups.get(t)!.shift()!;
        const prev = out[out.length - 1];
        // Avoid back-to-back topics across round boundaries, unless the last round
        // made no progress at all (then accept the repeat; guarantees termination).
        if (prev && prev.topicId === t && round.length > 1 && !stalled) {
          groups.get(t)!.unshift(card);
          continue;
        }
        out.push({ problemId: card.problemId, topicId: card.topicId, due: card.due });
        added = true;
        if (out.length >= limit) return out;
      }
    }
    stalled = out.length === before;
  }
  return out;
}

/** When is the next review due (epoch ms), if nothing is due now? */
export function nextReviewAt(snapshot: ProgressSnapshot, now: number): number | null {
  let best: number | null = null;
  for (const c of snapshot.cards.values()) {
    if (c.reps === 0 || c.due <= now) continue;
    if (best === null || c.due < best) best = c.due;
  }
  return best;
}

/** Deterministic shuffle (mulberry32) for mixed sets. */
export function seededShuffle<T>(items: readonly T[], seed: number): T[] {
  let a = seed >>> 0;
  const rand = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}
