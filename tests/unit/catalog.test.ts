import { describe, expect, it } from 'vitest';
import { buildCatalog, learningOrder, topicsOfCourse } from '@/content/catalog';
import { makeRaw } from '../fixtures/catalog';
import { loadContent } from '../../scripts/lib/load-content';

const errorsOf = (raw: ReturnType<typeof makeRaw>) =>
  buildCatalog(raw)
    .issues.filter((i) => i.level === 'error')
    .map((i) => i.message)
    .join('\n');

describe('buildCatalog (loader + validator)', () => {
  it('accepts a valid catalog with no errors', () => {
    expect(errorsOf(makeRaw())).toBe('');
  });

  it('orders topics prerequisites-first across courses', () => {
    const { catalog } = buildCatalog(makeRaw());
    const order = learningOrder(catalog);
    expect(order.indexOf('alg.factoring')).toBeLessThan(order.indexOf('calc.limits'));
    expect(order.indexOf('calc.limits')).toBeLessThan(order.indexOf('calc.chain'));
    expect(topicsOfCourse(catalog, 'calc').map((t) => t.slug)).toEqual(['limits', 'derivs', 'chain', 'future', 'after-future']);
  });

  it('reports a broken prerequisite reference', () => {
    const raw = makeRaw();
    const fm = raw.lessons['content/courses/calc/units/01-main/lessons/chain.mdx']!.frontmatter as { prerequisites: string[] };
    fm.prerequisites.push('calc.does-not-exist');
    expect(errorsOf(raw)).toMatch(/prerequisite "calc.does-not-exist" does not exist/);
  });

  it('reports a prerequisite cycle (even across courses)', () => {
    const raw = makeRaw();
    const fm = raw.lessons['content/courses/alg/units/01-main/lessons/basics.mdx']!.frontmatter as { prerequisites: string[] };
    fm.prerequisites.push('calc.derivs');
    expect(errorsOf(raw)).toMatch(/prerequisite cycle/);
  });

  it('reports duplicate problem ids', () => {
    const raw = makeRaw();
    const p = raw.practice['content/courses/calc/units/01-main/practice/chain.yaml']!;
    p.problems[1]!.id = p.problems[0]!.id;
    expect(errorsOf(raw)).toMatch(/duplicate problem id/);
  });

  it('reports a topic id that does not match its file', () => {
    const raw = makeRaw();
    (raw.lessons['content/courses/calc/units/01-main/lessons/chain.mdx']!.frontmatter as { id: string }).id = 'calc.chain-rule';
    expect(errorsOf(raw)).toMatch(/must be "calc.chain"/);
  });

  it('reports schema errors in frontmatter', () => {
    const raw = makeRaw();
    (raw.lessons['content/courses/calc/units/01-main/lessons/chain.mdx']!.frontmatter as { estMinutes: unknown }).estMinutes = 'soon';
    expect(errorsOf(raw)).toMatch(/frontmatter/);
  });

  it('enforces the ready-topic content scale', () => {
    const raw = makeRaw();
    raw.lessons['content/courses/calc/units/01-main/lessons/chain.mdx']!.exampleCount = 1;
    raw.practice['content/courses/calc/units/01-main/practice/chain.yaml']!.problems.splice(0, 3);
    const msg = errorsOf(raw);
    expect(msg).toMatch(/at least 2 <WorkedExample>/);
    expect(msg).toMatch(/needs at least 10 problems|at least 10/);
  });

  it('enforces easy-to-hard ordering of practice sets', () => {
    const raw = makeRaw();
    const probs = raw.practice['content/courses/calc/units/01-main/practice/chain.yaml']!.problems;
    probs.reverse();
    expect(errorsOf(raw)).toMatch(/out of order/);
  });

  it('only needs id, title and prerequisites for planned topics', () => {
    const { catalog } = buildCatalog(makeRaw());
    const t = catalog.topicsById.get('calc.future')!;
    expect(t.status).toBe('planned');
    expect(t.problemCount).toBe(0);
  });

  it('rejects a topic not listed in its unit.yaml', () => {
    const raw = makeRaw();
    const u = raw.units['content/courses/calc/units/01-main/unit.yaml'] as { topics: string[] };
    u.topics = u.topics.filter((t) => t !== 'chain');
    expect(errorsOf(raw)).toMatch(/not listed in its unit.yaml/);
  });
});

describe('the real content tree', () => {
  const { catalog, issues } = loadContent();

  it('loads with no errors', () => {
    expect(issues.filter((i) => i.level === 'error')).toEqual([]);
  });

  it('has all five core courses plus the four later courses (planned stubs until written)', () => {
    const ids = catalog.courses.map((c) => c.id);
    for (const id of ['precalc', 'calc1', 'calc2', 'calc3', 'diffeq', 'linalg', 'phasors', 'signals', 'probstats']) expect(ids).toContain(id);
    for (const id of ['linalg', 'phasors', 'signals', 'probstats']) {
      const c = catalog.coursesById.get(id)!;
      expect(['planned', 'active']).toContain(c.status);
      if (c.status === 'planned') expect(c.unitIds).toEqual([]);
    }
  });

  it('has the Calc 2 Integration Techniques unit fully ready', () => {
    const unit = catalog.unitsById.get('calc2.integration-techniques')!;
    expect(unit.topicIds).toHaveLength(11);
    for (const id of unit.topicIds) {
      const t = catalog.topicsById.get(id)!;
      expect(t.status, id).toBe('ready');
      expect(t.problemCount, id).toBeGreaterThanOrEqual(10);
      expect(t.exampleCount, id).toBeGreaterThanOrEqual(2);
    }
    expect(unit.reviewCount).toBeGreaterThanOrEqual(10);
  });

  it('links Calc 2 prerequisites back into Calc 1 and Precalc', () => {
    const pf = catalog.topicsById.get('calc2.partial-fractions')!;
    expect(pf.prerequisites.some((p) => p.startsWith('precalc.'))).toBe(true);
  });
});
