import { describe, expect, it } from "vitest";
import { bandwidth, bodeAt, magAsymptote, phaseAsymptote, resonantPeak } from "@/widgets/bode";

describe("bode exact response", () => {
  it("first-order low-pass is -3 dB and -45 deg at the corner", () => {
    const p = bodeAt("lp1", 2, 1, 2);
    expect(p.db).toBeCloseTo(-10 * Math.log10(2), 10);
    expect(p.phase).toBeCloseTo(-45, 10);
  });
  it("first-order high-pass mirrors the low-pass", () => {
    const p = bodeAt("hp1", 5, 1, 5);
    expect(p.mag).toBeCloseTo(Math.SQRT1_2, 10);
    expect(p.phase).toBeCloseTo(45, 10);
  });
  it("second-order sections have gain Q (lp, hp) or 1 (bp) at wc", () => {
    for (const Q of [0.3, 0.707, 2, 8]) {
      expect(bodeAt("lp2", 3, Q, 3).mag).toBeCloseTo(Q, 10);
      expect(bodeAt("hp2", 3, Q, 3).mag).toBeCloseTo(Q, 10);
      expect(bodeAt("bp2", 3, Q, 3).mag).toBeCloseTo(1, 10);
      expect(bodeAt("lp2", 3, Q, 3).phase).toBeCloseTo(-90, 10);
      expect(bodeAt("bp2", 3, Q, 3).phase).toBeCloseTo(0, 10);
    }
  });
  it("phase is continuous through the corner and reaches -180 for lp2", () => {
    const a = bodeAt("lp2", 1, 5, 0.999).phase;
    const b = bodeAt("lp2", 1, 5, 1.001).phase;
    expect(Math.abs(a - b)).toBeLessThan(2);
    expect(bodeAt("lp2", 1, 5, 1e4).phase).toBeCloseTo(-180, 1);
  });
  it("band-pass is -3 dB at the edges of a band of width wc/Q", () => {
    const wc = 10;
    const Q = 4;
    const B = bandwidth(wc, Q);
    // edges: w = sqrt(wc^2 + B^2/4) ± B/2
    const mid = Math.sqrt(wc * wc + (B * B) / 4);
    expect(bodeAt("bp2", wc, Q, mid + B / 2).db).toBeCloseTo(-10 * Math.log10(2), 8);
    expect(bodeAt("bp2", wc, Q, mid - B / 2).db).toBeCloseTo(-10 * Math.log10(2), 8);
  });
});

describe("bode asymptotes", () => {
  it("match the exact curve far from the corner", () => {
    for (const kind of ["lp1", "hp1", "lp2", "hp2", "bp2"] as const) {
      for (const x of [-2, 3]) {
        const exact = bodeAt(kind, 1, 2, 10 ** x).db;
        expect(magAsymptote(kind, 1, 2, x)).toBeCloseTo(exact, 1);
        expect(phaseAsymptote(kind, 1, 2, x)).toBeCloseTo(bodeAt(kind, 1, 2, 10 ** x).phase, -0.5);
      }
    }
  });
  it("slopes are 20 dB/decade per order", () => {
    expect(magAsymptote("lp1", 1, 1, 2) - magAsymptote("lp1", 1, 1, 1)).toBeCloseTo(-20, 10);
    expect(magAsymptote("lp2", 1, 1, 2) - magAsymptote("lp2", 1, 1, 1)).toBeCloseTo(-40, 10);
    expect(magAsymptote("hp2", 1, 1, -2) - magAsymptote("hp2", 1, 1, -1)).toBeCloseTo(-40, 10);
  });
  it("phase asymptote passes through the midpoint at wc", () => {
    expect(phaseAsymptote("lp1", 3, 1, Math.log10(3))).toBeCloseTo(-45, 10);
    expect(phaseAsymptote("lp2", 3, 5, Math.log10(3))).toBeCloseTo(-90, 10);
  });
});

describe("resonant peak", () => {
  it("exists only above Q = 1/sqrt2 and matches the sampled maximum", () => {
    expect(resonantPeak(0.5).exists).toBe(false);
    const Q = 3;
    let best = -Infinity;
    for (let i = 0; i < 20000; i++) best = Math.max(best, bodeAt("lp2", 1, Q, 0.5 + i * 0.00005).db);
    expect(resonantPeak(Q).db).toBeCloseTo(best, 4);
  });
});
