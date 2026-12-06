import { describe, expect, it } from 'vitest';
import { makeCatalog } from '../fixtures/catalog';

describe('test fixture', () => {
  it('builds a valid catalog', () => {
    const c = makeCatalog();
    expect(c.topics.map((t) => t.id)).toContain('calc.after-future');
    expect(c.topicsById.get('calc.limits')!.problemCount).toBe(10);
  });
});
