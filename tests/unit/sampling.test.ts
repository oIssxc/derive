import { describe, expect, it } from "vitest";
import { aliasOf, biquadImpulse, pairCoeffs, polar, reconstructed, sampleCos, sincInterp, zMagnitude, zStability } from "@/widgets/sampling";

describe("aliasing", () => {
  it("folds frequencies into [0, fs/2]", () => {
    expect(aliasOf(3, 10).apparent).toBeCloseTo(3, 12);
    expect(aliasOf(3, 10).aliased).toBe(false);
    expect(aliasOf(7, 10).apparent).toBeCloseTo(3, 12);
    expect(aliasOf(7, 10).signed).toBeCloseTo(-3, 12);
    expect(aliasOf(12, 10).apparent).toBeCloseTo(2, 12);
    expect(aliasOf(60, 50).apparent).toBeCloseTo(10, 12);
    expect(aliasOf(12, 10).aliased).toBe(true);
  });
  it("the alias passes through every sample", () => {
    for (const [f, fs, phi] of [[7, 10, 0.4], [13, 5, -1], [2, 10, 0.3], [9.5, 4, 1.1]] as [number, number, number][]) {
      const r = reconstructed(f, fs, phi);
      for (const s of sampleCos(f, fs, phi, 2)) expect(r(s.t)).toBeCloseTo(s.v, 9);
    }
  });
  it("matches sinc interpolation away from the window edges", () => {
    const f = 7, fs = 10, phi = 0.4;
    const samples = sampleCos(f, fs, phi, 400).map((s) => s.v);
    const r = reconstructed(f, fs, phi);
    for (const t of [199.93, 200.05, 200.31]) expect(sincInterp(samples, fs, t)).toBeCloseTo(r(t), 2);
  });
});

describe("z-plane", () => {
  it("evaluates |H| on the unit circle", () => {
    // H(z) = z/(z - 0.5): |H(e^{j0})| = 2, |H(e^{jπ})| = 2/3
    expect(zMagnitude([{ re: 0, im: 0 }], [{ re: 0.5, im: 0 }], 0)).toBeCloseTo(2, 12);
    expect(zMagnitude([{ re: 0, im: 0 }], [{ re: 0.5, im: 0 }], Math.PI)).toBeCloseTo(2 / 3, 12);
    // a zero on the unit circle nulls that frequency
    expect(zMagnitude([polar(1, 1), polar(1, -1)], [polar(0.9, 0.5), polar(0.9, -0.5)], 1)).toBeCloseTo(0, 12);
  });
  it("computes the biquad impulse response", () => {
    const p = polar(0.8, Math.PI / 3);
    const a = pairCoeffs(p);
    expect(a[1]).toBeCloseTo(-0.8, 12);
    expect(a[2]).toBeCloseTo(0.64, 12);
    // 1/(1 - 2r cos θ z^-1 + r^2 z^-2): h[n] = r^n sin((n+1)θ)/sin θ
    const h = biquadImpulse([1, 0, 0], a, 12);
    h.forEach((v, n) => expect(v).toBeCloseTo(0.8 ** n * Math.sin((n + 1) * Math.PI / 3) / Math.sin(Math.PI / 3), 10));
  });
  it("classifies stability by pole radius", () => {
    expect(zStability([polar(0.9, 1), polar(0.9, -1)])).toBe("stable");
    expect(zStability([polar(1, 1)])).toBe("marginal");
    expect(zStability([polar(1.1, 0)])).toBe("unstable");
  });
});
