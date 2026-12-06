import { describe, expect, it } from 'vitest';
import { ancestorsWithDepth, buildGraph, descendants, findBrokenRefs, findCycles, topoSort } from '@/content/graph';

const g = buildGraph([
  { id: 'a', prerequisites: [] },
  { id: 'b', prerequisites: ['a'] },
  { id: 'c', prerequisites: ['b'] },
  { id: 'd', prerequisites: ['a', 'c'] },
]);

describe('graph', () => {
  it('finds broken references', () => {
    expect(findBrokenRefs(buildGraph([{ id: 'x', prerequisites: ['nope'] }]))).toEqual([{ from: 'x', missing: 'nope' }]);
    expect(findBrokenRefs(g)).toEqual([]);
  });

  it('finds cycles, including self-loops and long cycles', () => {
    expect(findCycles(g)).toEqual([]);
    const cyc = findCycles(
      buildGraph([
        { id: 'a', prerequisites: ['c'] },
        { id: 'b', prerequisites: ['a'] },
        { id: 'c', prerequisites: ['b'] },
      ]),
    );
    expect(cyc).toHaveLength(1);
    expect(new Set(cyc[0])).toEqual(new Set(['a', 'b', 'c']));
  });

  it('topologically sorts prerequisites first', () => {
    const order = topoSort(g);
    for (const [id, ps] of g.prereqs) for (const p of ps) expect(order.indexOf(p)).toBeLessThan(order.indexOf(id));
  });

  it('respects a tie-break order in topoSort', () => {
    const h = buildGraph([
      { id: 'z', prerequisites: [] },
      { id: 'y', prerequisites: [] },
    ]);
    expect(topoSort(h, (id) => (id === 'z' ? 0 : 1))).toEqual(['z', 'y']);
  });

  it('computes ancestors with their shortest depth, up to a limit', () => {
    const anc = ancestorsWithDepth(g, 'd');
    expect(anc.get('a')).toBe(1); // direct, even though also reachable at depth 3
    expect(anc.get('c')).toBe(1);
    expect(anc.get('b')).toBe(2);
    expect(ancestorsWithDepth(g, 'd', 1).has('b')).toBe(false);
  });

  it('computes all descendants', () => {
    expect(descendants(g, 'a')).toEqual(new Set(['b', 'c', 'd']));
    expect(descendants(g, 'd')).toEqual(new Set());
  });
});
