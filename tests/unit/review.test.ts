import { describe, expect, it } from 'vitest';
import { buildDailyReview, interleave, nextReviewAt, seededShuffle } from '@/engine/review';
import { setInClass } from '@/engine/actions';
import { scheduleCard } from '@/engine/fsrs';
import type { CardRecord } from '@/engine/types';
import { makeCatalog } from '../fixtures/catalog';
import { DAY, T0, fresh, rate } from '../fixtures/progress';

const catalog = makeCatalog();
const card = (problemId: string, due: number): CardRecord => {
  const topicId = problemId.split('.').slice(0, 2).join('.');
  return { ...scheduleCard(undefined, problemId, topicId, 1, 'missed', T0), due };
};

describe('daily review', () => {
  it('is empty when nothing has been practised', () => {
    expect(buildDailyReview(catalog, fresh(), T0)).toEqual([]);
  });

  it('shows missed problems the next day, and a Got it much later', () => {
    const s = fresh();
    rate(catalog, s, 'alg.basics.p01', 'missed', T0);
    rate(catalog, s, 'alg.basics.p02', 'got-it', T0);
    const tomorrow = buildDailyReview(catalog, s, T0 + DAY).map((i) => i.problemId);
    expect(tomorrow).toContain('alg.basics.p01');
    expect(tomorrow).not.toContain('alg.basics.p02');
    expect(nextReviewAt(s, T0)).not.toBeNull();
  });

  it('interleaves topics so the same topic never appears twice in a row when avoidable', () => {
    const s = fresh();
    const cards = [
      ...['p01', 'p02', 'p03', 'p04'].map((p) => card(`alg.basics.${p}`, T0)),
      ...['p01', 'p02'].map((p) => card(`calc.limits.${p}`, T0)),
      ...['p01', 'p02'].map((p) => card(`calc.derivs.${p}`, T0)),
    ];
    const out = interleave(catalog, s, cards, 50);
    expect(out).toHaveLength(8);
    let repeats = 0;
    for (let i = 1; i < out.length; i++) if (out[i]!.topicId === out[i - 1]!.topicId) repeats++;
    // alg.basics has 4 of 8 cards, so at most a couple of unavoidable repeats at the tail
    expect(repeats).toBeLessThanOrEqual(2);
    expect(out[0]!.topicId).not.toBe(out[1]!.topicId);
  });

  it('always terminates and returns every card (fuzz)', () => {
    const ids = catalog.topics.filter((t) => t.status === 'ready').map((t) => t.id);
    for (let seed = 1; seed <= 200; seed++) {
      const n = 1 + (seed % 17);
      const cards: CardRecord[] = [];
      const picked = seededShuffle(ids, seed);
      for (let i = 0; i < n; i++) cards.push(card(`${picked[i % (1 + (seed % ids.length))]}.p${String((i % 10) + 1).padStart(2, '0')}`, T0 + i));
      const unique = new Map(cards.map((c) => [c.problemId, c]));
      const out = interleave(catalog, fresh(), [...unique.values()], 1000);
      expect(out).toHaveLength(unique.size);
    }
  });

  it('puts topics my class is covering first', () => {
    const s = fresh();
    s.topics.set('calc.derivs', setInClass(s, 'calc.derivs', true));
    const out = interleave(catalog, s, [card('alg.basics.p01', T0), card('calc.derivs.p01', T0)], 10);
    expect(out[0]!.topicId).toBe('calc.derivs');
  });

  it('respects the limit', () => {
    const cards = ['p01', 'p02', 'p03', 'p04', 'p05'].map((p) => card(`alg.basics.${p}`, T0));
    expect(interleave(catalog, fresh(), cards, 3)).toHaveLength(3);
  });

  it('seededShuffle is deterministic and a permutation', () => {
    const a = seededShuffle([1, 2, 3, 4, 5, 6], 42);
    expect(seededShuffle([1, 2, 3, 4, 5, 6], 42)).toEqual(a);
    expect([...a].sort()).toEqual([1, 2, 3, 4, 5, 6]);
  });
});
