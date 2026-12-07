import { describe, expect, it } from "vitest";
import { drivenResponse, gain, oscillatorParams, practicalResonance, steadyState } from "@/widgets/driven";

/** Residual m x'' + gamma x' + k x - F0 cos(omega t) by central differences. */
function residual(f: (t: number) => number, m: number, g: number, k: number, F0: number, w: number, t: number) {
  const h = 1e-3;
  const d1 = (f(t + h) - f(t - h)) / (2 * h);
  const d2 = (f(t + h) - 2 * f(t) + f(t - h)) / (h * h);
  return m * d2 + g * d1 + k * f(t) - F0 * Math.cos(w * t);
}

describe("driven oscillator", () => {
  it("matches the textbook steady state of q'' + 2q' + 5q = 10 cos t", () => {
    const s = steadyState(1, 2, 5, 10, 1);
    expect(s.A).toBeCloseTo(2, 12);
    expect(s.B).toBeCloseTo(1, 12);
    expect(s.amplitude).toBeCloseTo(Math.sqrt(5), 12);
    expect(s.phase).toBeCloseTo(Math.atan(0.5), 12);
    expect(s.resonant).toBe(false);
  });

  it("phase lag runs from 0 through pi/2 at omega0 to nearly pi", () => {
    expect(steadyState(1, 0.5, 4, 1, 0.1).phase).toBeLessThan(0.05);
    expect(steadyState(1, 0.5, 4, 1, 2).phase).toBeCloseTo(Math.PI / 2, 12);
    expect(steadyState(1, 0.5, 4, 1, 20).phase).toBeGreaterThan(3.1);
  });

  it("solves the IVP for damped, undamped and resonant drives", () => {
    const cases: [number, number, number, number, number, number, number][] = [
      [1, 2, 5, 10, 1, 0, 0],
      [2, 0.3, 8, 1, 1.7, 0.5, -1],
      [1, 0, 4, 3, 1, 0, 0], // undamped, off resonance (beats)
      [1, 0, 4, 3, 2, 0.2, 0], // undamped, exactly at resonance
      [1, 4, 1, 1, 0.5, 0, 0], // overdamped
      [1, 2, 1, 1, 0.5, 1, 0], // critically damped
    ];
    for (const [m, g, k, F0, w, x0, v0] of cases) {
      const r = drivenResponse(m, g, k, F0, w, x0, v0);
      for (const t of [0.4, 1.3, 3.7, 8.2]) {
        expect(residual(r.x, m, g, k, F0, w, t) / Math.max(1, Math.abs(r.x(t)))).toBeCloseTo(0, 3);
        expect(r.x(t)).toBeCloseTo(r.xc(t) + r.xp(t), 12);
      }
      expect(r.x(0)).toBeCloseTo(x0, 10);
      expect((r.x(1e-5) - r.x(-1e-5)) / 2e-5).toBeCloseTo(v0, 5);
    }
  });

  it("flags undamped resonance and grows linearly", () => {
    const r = drivenResponse(1, 0, 4, 4, 2);
    expect(r.steady.resonant).toBe(true);
    expect(gain(1, 0, 4, 2)).toBe(Infinity);
    // x = t sin 2t: the peaks near t = (4n + 1) pi / 4 grow like t.
    expect(r.x((9 * Math.PI) / 4)).toBeCloseTo((9 * Math.PI) / 4, 6);
  });

  it("finds the practical resonance peak of the gain curve", () => {
    const [m, g, k] = [1, 0.8, 4];
    const wr = practicalResonance(m, g, k);
    expect(wr).toBeCloseTo(Math.sqrt(4 - 0.32), 12);
    let best = 0;
    let arg = 0;
    for (let w = 0.01; w < 5; w += 0.0005) {
      const G = gain(m, g, k, w);
      if (G > best) [best, arg] = [G, w];
    }
    expect(arg).toBeCloseTo(wr!, 3);
    expect(practicalResonance(1, 3, 4)).toBeNull(); // gamma^2 = 9 >= 2km = 8
  });

  it("computes omega0, zeta and Q", () => {
    const p = oscillatorParams(0.5, 1, 50);
    expect(p.omega0).toBeCloseTo(10, 12);
    expect(p.zeta).toBeCloseTo(0.1, 12);
    expect(p.Q).toBeCloseTo(5, 12);
    expect(oscillatorParams(1, 0, 1).Q).toBe(Infinity);
  });
});
