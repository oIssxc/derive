import { describe, expect, it } from 'vitest';
import { approximate, arcLength, betweenArea, bisect, reference, shellVolume, washerVolume } from '@/widgets/numeric';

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
