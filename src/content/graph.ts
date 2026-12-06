/**
 * Knowledge-graph utilities. Nodes are topic ids; an edge `a -> b` means
 * "a is a prerequisite of b".
 */

export interface PrereqGraph {
  /** topic id -> its direct prerequisites */
  prereqs: ReadonlyMap<string, readonly string[]>;
  /** topic id -> topics that list it as a prerequisite */
  dependents: ReadonlyMap<string, readonly string[]>;
}

export function buildGraph(nodes: Iterable<{ id: string; prerequisites: readonly string[] }>): PrereqGraph {
  const prereqs = new Map<string, string[]>();
  const dependents = new Map<string, string[]>();
  for (const n of nodes) {
    prereqs.set(n.id, [...n.prerequisites]);
    if (!dependents.has(n.id)) dependents.set(n.id, []);
  }
  for (const [id, ps] of prereqs) {
    for (const p of ps) {
      if (!dependents.has(p)) dependents.set(p, []);
      dependents.get(p)!.push(id);
    }
  }
  return { prereqs, dependents };
}

/** Prerequisite ids that do not exist as nodes. */
export function findBrokenRefs(graph: PrereqGraph): { from: string; missing: string }[] {
  const out: { from: string; missing: string }[] = [];
  for (const [id, ps] of graph.prereqs) {
    for (const p of ps) if (!graph.prereqs.has(p)) out.push({ from: id, missing: p });
  }
  return out;
}

/**
 * Find cycles with an iterative DFS. Returns each cycle as a list of ids
 * (first id repeated at the end), deduplicated by rotation.
 */
export function findCycles(graph: PrereqGraph): string[][] {
  const WHITE = 0;
  const GREY = 1;
  const BLACK = 2;
  const color = new Map<string, number>();
  const cycles: string[][] = [];
  const seen = new Set<string>();

  for (const start of graph.prereqs.keys()) {
    if ((color.get(start) ?? WHITE) !== WHITE) continue;
    const stack: { id: string; i: number }[] = [{ id: start, i: 0 }];
    const path: string[] = [start];
    color.set(start, GREY);
    while (stack.length) {
      const top = stack[stack.length - 1]!;
      const ps = graph.prereqs.get(top.id) ?? [];
      if (top.i < ps.length) {
        const next = ps[top.i++]!;
        if (!graph.prereqs.has(next)) continue;
        const c = color.get(next) ?? WHITE;
        if (c === WHITE) {
          color.set(next, GREY);
          stack.push({ id: next, i: 0 });
          path.push(next);
        } else if (c === GREY) {
          const cyc = path.slice(path.indexOf(next));
          const key = canonicalCycleKey(cyc);
          if (!seen.has(key)) {
            seen.add(key);
            cycles.push([...cyc, next]);
          }
        }
      } else {
        color.set(top.id, BLACK);
        stack.pop();
        path.pop();
      }
    }
  }
  return cycles;
}

function canonicalCycleKey(cyc: string[]): string {
  let best = 0;
  for (let i = 1; i < cyc.length; i++) if (cyc[i]! < cyc[best]!) best = i;
  return [...cyc.slice(best), ...cyc.slice(0, best)].join('>');
}

/** Topological order (prerequisites first). Assumes no cycles; ties broken by `order` then id. */
export function topoSort(graph: PrereqGraph, order?: (id: string) => number): string[] {
  const indeg = new Map<string, number>();
  for (const [id, ps] of graph.prereqs) indeg.set(id, ps.filter((p) => graph.prereqs.has(p)).length);
  const rank = order ?? (() => 0);
  const ready = [...indeg].filter(([, d]) => d === 0).map(([id]) => id);
  const cmp = (a: string, b: string) => rank(a) - rank(b) || a.localeCompare(b);
  ready.sort(cmp);
  const out: string[] = [];
  while (ready.length) {
    const id = ready.shift()!;
    out.push(id);
    for (const d of graph.dependents.get(id) ?? []) {
      const n = (indeg.get(d) ?? 0) - 1;
      indeg.set(d, n);
      if (n === 0) {
        ready.push(d);
        ready.sort(cmp);
      }
    }
  }
  return out;
}

/** All ancestors (transitive prerequisites) with their distance from `id`. */
export function ancestorsWithDepth(graph: PrereqGraph, id: string, maxDepth = Infinity): Map<string, number> {
  const out = new Map<string, number>();
  let frontier = [id];
  let depth = 0;
  while (frontier.length && depth < maxDepth) {
    depth++;
    const next: string[] = [];
    for (const f of frontier) {
      for (const p of graph.prereqs.get(f) ?? []) {
        if (out.has(p) || p === id) continue;
        out.set(p, depth);
        next.push(p);
      }
    }
    frontier = next;
  }
  return out;
}

/** All descendants (topics that transitively depend on `id`). */
export function descendants(graph: PrereqGraph, id: string): Set<string> {
  const out = new Set<string>();
  const stack = [id];
  while (stack.length) {
    const cur = stack.pop()!;
    for (const d of graph.dependents.get(cur) ?? []) {
      if (!out.has(d)) {
        out.add(d);
        stack.push(d);
      }
    }
  }
  return out;
}
