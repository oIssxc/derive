import { describe, expect, it } from 'vitest';
import { approximate, arcLength, betweenArea, bisect, cumulativeIntegral, mvtPoints, newtonSteps, signChanges, signIntervals, reference, shellVolume, washerVolume } from '@/widgets/numeric';

describe('numeric rules', () => {
  it('Simpson is exact for cubics', () => {
    expect(approximate((x) => x ** 3 - 2 * x, 0, 2, 4, 'simpson')).toBeCloseTo(0, 12);
  });
  it('midpoint beats left for a smooth function', () => {
    const f = (x: number) => Math.exp(x);
    const exact = Math.E - 1;
    expect(Math.abs(approximate(f, 0, 1, 10, 'midpoint') - exact)).toBeLessThan(Math.abs(approximate(f, 0, 1, 10, 'left') - exact));
    expect(reference(f, 0, 1)).toBeCloseTo(exact, 10);
  });
});

describe('application helpers', () => {
  it('area between x and x^2 is 1/6', () => {
    expect(betweenArea((x) => x, (x) => x * x, 0, 1)).toBeCloseTo(1 / 6, 8);
  });
  it('crossing curves: |f - g| differs from the signed integral', () => {
    const area = betweenArea((x) => x, (x) => x ** 3, -1, 1);
    const signed = betweenArea((x) => x, (x) => x ** 3, -1, 1, true);
    expect(area).toBeCloseTo(0.5, 5);
    expect(signed).toBeCloseTo(0, 8);
  });
  it('disk volume of a cone matches (1/3)πr²h', () => {
    expect(washerVolume((x) => x, () => 0, 0, 3)).toBeCloseTo((Math.PI * 9 * 3) / 3, 6);
  });
  it('washers and shells agree on the same solid', () => {
    // Region under y = x^2 on [0, 1] revolved about the y-axis: shells 2π∫x·x² = π/2.
    const shells = shellVolume((x) => x, (x) => x * x, 0, 1);
    // Washers in y: outer radius 1, inner radius √y, y from 0 to 1.
    const washers = washerVolume(() => 1, (y) => Math.sqrt(y), 0, 1);
    expect(shells).toBeCloseTo(Math.PI / 2, 6);
    expect(washers).toBeCloseTo(shells, 6);
  });
  it('arc length of a line segment is its length', () => {
    expect(arcLength((x) => 2 * x + 1, 0, 3)).toBeCloseTo(3 * Math.sqrt(5), 6);
  });
  it('arc length of the unit upper semicircle is π (interior interval)', () => {
    expect(arcLength((x) => Math.sqrt(1 - x * x), -0.6, 0.6)).toBeCloseTo(2 * Math.asin(0.6), 5);
  });
});

describe('bisection', () => {
  it('traps sqrt(2) in a halving interval', () => {
    const h = bisect((x) => x * x - 2, 1, 2, 3);
    const last = h[h.length - 1]!;
    expect(last.lo).toBe(1.375);
    expect(last.hi).toBe(1.5);
    expect(last.mid).toBe(1.4375);
  });
  it('converges to the root of x^3 + x - 1', () => {
    const h = bisect((x) => x ** 3 + x - 1, 0, 1, 30);
    expect(h[h.length - 1]!.mid).toBeCloseTo(0.6823278, 6);
  });
});

describe("mvtPoints", () => {
  it("finds c = 2/sqrt(3) for x^3 - x on [0, 2]", () => {
    const cs = mvtPoints((x) => 3 * x * x - 1, 3, 0, 2);
    expect(cs).toHaveLength(1);
    expect(cs[0]).toBeCloseTo(2 / Math.sqrt(3), 6);
  });
  it("finds c = pi/2 for sin on [0, pi]", () => {
    const cs = mvtPoints(Math.cos, 0, 0, Math.PI);
    expect(cs).toHaveLength(1);
    expect(cs[0]).toBeCloseTo(Math.PI / 2, 6);
  });
  it("finds several points for a wiggly function", () => {
    const f = (x: number) => x + Math.sin(3 * x);
    const avg = (f(4) - f(0)) / 4;
    expect(mvtPoints((x) => 1 + 3 * Math.cos(3 * x), avg, 0, 4).length).toBeGreaterThanOrEqual(3);
  });
});

describe("signChanges / signIntervals", () => {
  it("finds the critical points of x^3 - 3x", () => {
    const cs = signChanges((x) => 3 * x * x - 3, -3, 3);
    expect(cs).toHaveLength(2);
    expect(cs[0]).toBeCloseTo(-1, 6);
    expect(cs[1]).toBeCloseTo(1, 6);
  });
  it("labels increasing / decreasing intervals", () => {
    const g = (x: number) => 3 * x * x - 3;
    const iv = signIntervals(g, -3, 3, signChanges(g, -3, 3));
    expect(iv.map((i) => i.sign)).toEqual([1, -1, 1]);
  });
  it("ignores a double root with no sign change", () => {
    expect(signChanges((x) => x * x, -1, 1.3)).toHaveLength(0);
  });
  it("skips over a vertical asymptote without a false root", () => {
    // 1/x changes sign at 0 through infinity; that is a real sign change of f′ but not a zero
    expect(signChanges((x) => 1 / x, -1, 1.01)).toHaveLength(1);
  });
});

describe("newtonSteps", () => {
  it("converges quadratically to sqrt(2)", () => {
    const s = newtonSteps((x) => x * x - 2, (x) => 2 * x, 1, 5);
    expect(s[0]!.next).toBeCloseTo(1.5, 12);
    expect(s[1]!.next).toBeCloseTo(17 / 12, 12);
    expect(s[4]!.next).toBeCloseTo(Math.SQRT2, 14);
  });
  it("stops when the derivative is zero", () => {
    expect(newtonSteps((x) => x * x - 2, (x) => 2 * x, 0)).toHaveLength(0);
  });
  it("shows the cube-root failure: iterates double and alternate", () => {
    const s = newtonSteps(Math.cbrt, (x) => 1 / (3 * Math.cbrt(x) ** 2), 1, 4);
    expect(s.map((t) => Math.round(t.next))).toEqual([-2, 4, -8, 16]);
  });
});

describe("cumulativeIntegral", () => {
  it("accumulates sin from 0 to pi to 2", () => {
    const g = cumulativeIntegral(Math.sin, 0, Math.PI, 800);
    expect(g).toHaveLength(801);
    expect(g[0]).toBe(0);
    expect(g[800]).toBeCloseTo(2, 5);
    expect(g[400]).toBeCloseTo(1, 5);
  });
  it("is exact for linear integrands", () => {
    const g = cumulativeIntegral((t) => 2 * t + 1, 0, 3, 6);
    expect(g[6]).toBeCloseTo(12, 12);
  });
});
