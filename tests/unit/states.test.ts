import { describe, expect, it } from 'vitest';
import { completeLesson, setInClass, setSkipped } from '@/engine/actions';
import { computeTopicStates, courseProgress, nextUp } from '@/engine/states';
import { makeCatalog } from '../fixtures/catalog';
import { DAY, T0, fresh, master, rate } from '../fixtures/progress';

const catalog = makeCatalog();
const stateOf = (s: ReturnType<typeof fresh>, id: string, now = T0) => computeTopicStates(catalog, s, now).get(id)!.state;

describe('topic states and unlocking', () => {
  it('starts with roots available, dependents locked, planned topics planned', () => {
    const s = fresh();
    expect(stateOf(s, 'alg.basics')).toBe('available');
    expect(stateOf(s, 'alg.factoring')).toBe('locked');
    expect(stateOf(s, 'calc.limits')).toBe('locked');
    expect(stateOf(s, 'calc.future')).toBe('planned');
  });

  it('lists the unmet prerequisites as blockers, across courses', () => {
    const info = computeTopicStates(catalog, fresh(), T0).get('calc.limits')!;
    expect(info.blockers).toEqual(['alg.factoring']);
  });

  it('moves to in progress when the lesson is done or a problem is rated', () => {
    const s = fresh();
    const { topic } = completeLesson(s, 'alg.basics', T0);
    s.topics.set('alg.basics', topic);
    expect(stateOf(s, 'alg.basics')).toBe('in-progress');
  });

  it('unlocks dependents once a prerequisite is mastered', () => {
    const s = fresh();
    master(catalog, s, 'alg.basics', T0);
    expect(stateOf(s, 'alg.basics')).toBe('mastered');
    expect(stateOf(s, 'alg.factoring')).toBe('available');
    expect(stateOf(s, 'calc.limits')).toBe('locked');
    master(catalog, s, 'alg.factoring', T0);
    expect(stateOf(s, 'calc.limits')).toBe('available'); // cross-course unlock
  });

  it('"Skip ahead" marks a topic known and unlocks what depends on it', () => {
    const s = fresh();
    s.topics.set('alg.basics', setSkipped(s, 'alg.basics', true, T0));
    expect(stateOf(s, 'alg.basics')).toBe('mastered');
    expect(stateOf(s, 'alg.factoring')).toBe('available');
    s.topics.set('alg.basics', setSkipped(s, 'alg.basics', false, T0));
    expect(stateOf(s, 'alg.factoring')).toBe('locked');
  });

  it('a planned prerequisite never blocks on its own, but its prerequisites still count', () => {
    const s = fresh();
    expect(stateOf(s, 'calc.after-future')).toBe('locked'); // calc.future → calc.derivs is not mastered
    for (const id of ['alg.basics', 'alg.factoring', 'calc.limits', 'calc.derivs']) s.topics.set(id, setSkipped(s, id, true, T0));
    expect(stateOf(s, 'calc.after-future')).toBe('available');
  });

  it('free roam unlocks everything that has content', () => {
    const s = fresh();
    s.settings = { ...s.settings, freeRoam: true };
    expect(stateOf(s, 'calc.chain')).toBe('available');
    expect(stateOf(s, 'calc.future')).toBe('planned');
  });

  it('goes mastered → review due when FSRS cards come due', () => {
    const s = fresh();
    master(catalog, s, 'alg.basics', T0);
    expect(stateOf(s, 'alg.basics', T0 + 1000)).toBe('mastered');
    expect(stateOf(s, 'alg.basics', T0 + 60 * DAY)).toBe('review-due');
  });

  it('mastery is sticky: a later miss does not un-master a topic', () => {
    const s = fresh();
    master(catalog, s, 'alg.basics', T0);
    rate(catalog, s, 'alg.basics.p01', 'missed', T0 + DAY);
    rate(catalog, s, 'alg.basics.p04', 'missed', T0 + DAY);
    expect(stateOf(s, 'alg.basics', T0 + DAY)).not.toBe('available');
    expect(['mastered', 'review-due']).toContain(stateOf(s, 'alg.basics', T0 + DAY));
  });

  it('tracks course progress and suggests what to do next', () => {
    const s = fresh();
    master(catalog, s, 'alg.basics', T0);
    const states = computeTopicStates(catalog, s, T0);
    expect(courseProgress(catalog, states, 'alg')).toMatchObject({ total: 2, ready: 2, mastered: 1, fraction: 0.5 });
    expect(nextUp(catalog, states).map((t) => t.id)).toEqual(['alg.factoring']);
  });

  it('records "study alongside class" flags', () => {
    const s = fresh();
    s.topics.set('calc.limits', setInClass(s, 'calc.limits', true));
    expect(computeTopicStates(catalog, s, T0).get('calc.limits')!.inClass).toBe(true);
  });
});
