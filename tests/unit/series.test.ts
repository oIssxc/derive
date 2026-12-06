import { describe, expect, it } from "vitest";
import { SERIES, TAYLOR, binom, partialSums, taylorPoly, zeta, type SeriesKind, type TaylorKind } from "@/widgets/series";

describe("series numerics", () => {
  it("zeta matches known values", () => {
    expect(zeta(2)).toBeCloseTo(Math.PI ** 2 / 6, 9);
    expect(zeta(4)).toBeCloseTo(Math.PI ** 4 / 90, 9);
    expect(zeta(3)).toBeCloseTo(1.2020569031595942, 9);
  });
  it("partial sums approach the stated sums", () => {
    const cases: [SeriesKind, number, number, number][] = [
      ["geometric", 0.5, 200, 2],
      ["geometric", -0.8, 400, 1 / 1.8],
      ["telescoping", 0, 20000, 1],
      ["factorial", 0, 30, Math.E],
      ["altharmonic", 0, 200000, Math.LN2],
    ];
    for (const [k, p, N, s] of cases) {
      const ps = partialSums(k, N, p);
      expect(ps[ps.length - 1]!.s).toBeCloseTo(s, 4);
      expect(SERIES[k].sum(p)).toBeCloseTo(s, 9);
    }
  });
  it("divergent series report no sum", () => {
    expect(SERIES.harmonic.sum(0)).toBeNull();
    expect(SERIES.geometric.sum(1.1)).toBeNull();
    expect(SERIES.pseries.sum(1)).toBeNull();
  });
  it("telescoping partial sums are 1 - 1/(N+1)", () => {
    const ps = partialSums("telescoping", 9);
    expect(ps[8]!.s).toBeCloseTo(1 - 1 / 10, 12);
  });
});

describe("Taylor numerics", () => {
  it("high-degree polynomials match the function inside the radius", () => {
    const pts: [TaylorKind, number][] = [
      ["exp", 1.5], ["sin", 2], ["cos", -2.5], ["ln1p", 0.5], ["geometric", -0.5], ["atan", 0.5], ["sqrt1p", 0.6],
    ];
    for (const [k, x] of pts) expect(taylorPoly(k, 60, x)).toBeCloseTo(TAYLOR[k].f(x), 6);
  });
  it("low-degree polynomials are the familiar ones", () => {
    expect(taylorPoly("sin", 3, 0.1)).toBeCloseTo(0.1 - 0.001 / 6, 12);
    expect(taylorPoly("sqrt1p", 2, 0.1)).toBeCloseTo(1 + 0.05 - 0.01 / 8, 12);
  });
  it("binomial coefficients", () => {
    expect(binom(0.5, 2)).toBeCloseTo(-1 / 8, 12);
    expect(binom(5, 2)).toBe(10);
    expect(binom(-1, 3)).toBe(-1);
  });
  it("outside the radius the polynomials blow up", () => {
    expect(Math.abs(taylorPoly("geometric", 40, 1.2))).toBeGreaterThan(1000);
  });
});
