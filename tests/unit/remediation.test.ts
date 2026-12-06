import { describe, expect, it } from 'vitest';
import { suggestRemediation, weakestPrerequisite } from '@/engine/remediation';
import { setSkipped } from '@/engine/actions';
import { makeCatalog } from '../fixtures/catalog';
import { T0, fresh, master, rate } from '../fixtures/progress';

const catalog = makeCatalog();

describe('remediation', () => {
  it('stays quiet until there are repeated misses', () => {
    const s = fresh();
    rate(catalog, s, 'calc.derivs.p01', 'missed', T0);
    rate(catalog, s, 'calc.derivs.p02', 'got-it', T0 + 1);
    expect(suggestRemediation(catalog, s, 'calc.derivs')).toBeNull();
  });

  it('points at the weakest prerequisite, even in another course', () => {
    const s = fresh();
    master(catalog, s, 'alg.basics', T0);
    s.topics.set('alg.factoring', setSkipped(s, 'alg.factoring', true, T0)); // skipped, never practised
    master(catalog, s, 'calc.limits', T0);
    rate(catalog, s, 'calc.derivs.p01', 'missed', T0 + 10);
    rate(catalog, s, 'calc.derivs.p02', 'missed', T0 + 11);
    const sug = suggestRemediation(catalog, s, 'calc.derivs');
    expect(sug).not.toBeNull();
    expect(sug!.topic.id).toBe('alg.factoring'); // limits is mastered; the skipped algebra topic is the weak link
    expect(sug!.depth).toBe(2);
  });

  it('prefers a prerequisite with a high miss rate', () => {
    const s = fresh();
    master(catalog, s, 'alg.basics', T0);
    master(catalog, s, 'alg.factoring', T0);
    master(catalog, s, 'calc.limits', T0);
    for (const p of ['p02', 'p03', 'p05']) rate(catalog, s, `calc.limits.${p}`, 'missed', T0 + 5);
    const w = weakestPrerequisite(catalog, s, 'calc.derivs')!;
    expect(w.topic.id).toBe('calc.limits');
    expect(w.reason).toMatch(/missed or needed the walkthrough/);
  });

  it('prefers topics with content over planned ones', () => {
    const s = fresh();
    const w = weakestPrerequisite(catalog, s, 'calc.after-future')!;
    expect(w.planned).toBe(false);
    expect(w.topic.status).toBe('ready');
  });

  it('suggests the planned prerequisite when it is the only one', () => {
    const c = makeCatalog();
    const w = weakestPrerequisite(c, fresh(), 'calc.after-future', 1)!;
    expect(w.topic.id).toBe('calc.future');
    expect(w.planned).toBe(true);
    expect(w.reason).toMatch(/not written yet/);
  });
});
