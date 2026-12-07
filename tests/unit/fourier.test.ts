import { describe, expect, it } from "vitest";
import { coefficients, partialSum, peak, powerFraction, target, thd, wrap, type FourierWave } from "@/widgets/fourier";

const waves: FourierWave[] = ["square", "sawtooth", "triangle"];

/** (1/π)∫_{-π}^{π} g, by a fine midpoint rule (jumps are fine). */
function avg(g: (x: number) => number, n = 20000): number {
  const h = (2 * Math.PI) / n;
  let s = 0;
  for (let i = 0; i < n; i++) s += g(-Math.PI + (i + 0.5) * h);
  return (s * h) / Math.PI;
}

describe("Fourier numerics", () => {
  it("wrap reduces to [-π, π)", () => {
    expect(wrap(3 * Math.PI + 0.5)).toBeCloseTo(-Math.PI + 0.5, 12);
    expect(wrap(-0.3)).toBeCloseTo(-0.3, 12);
  });

  it("exact coefficients match the Euler–Fourier integrals", () => {
    for (const w of waves) {
      expect(avg((x) => target(w, x))).toBeCloseTo(0, 6); // a0
      for (let n = 1; n <= 7; n++) {
        const { a, b } = coefficients(w, n);
        expect(avg((x) => target(w, x) * Math.cos(n * x))).toBeCloseTo(a, 5);
        expect(avg((x) => target(w, x) * Math.sin(n * x))).toBeCloseTo(b, 5);
      }
    }
  });

  it("partial sums converge at points of continuity and to the midpoint at jumps", () => {
    expect(partialSum("triangle", 400, 1)).toBeCloseTo(target("triangle", 1), 3);
    expect(partialSum("square", 2001, Math.PI / 2)).toBeCloseTo(1, 3);
    expect(partialSum("square", 50, 0)).toBeCloseTo(0, 12);
    expect(partialSum("sawtooth", 50, Math.PI)).toBeCloseTo(0, 10);
  });

  it("Gibbs: the square-wave overshoot tends to (2/π)Si(π) ≈ 1.179, not to 1", () => {
    expect(peak("square", 9)).toBeGreaterThan(1.17);
    expect(peak("square", 99)).toBeCloseTo(1.1790, 3);
    expect(peak("triangle", 25)).toBeLessThan(1.0001);
  });

  it("Parseval: the power fraction increases to 1", () => {
    for (const w of waves) {
      expect(powerFraction(w, 1)).toBeLessThan(1);
      expect(powerFraction(w, 2000)).toBeCloseTo(1, 3);
    }
    expect(powerFraction("square", 1)).toBeCloseTo(8 / Math.PI ** 2, 12);
  });

  it("THD of the square wave is sqrt(π²/8 − 1) ≈ 48.3%", () => {
    expect(thd("square")).toBeCloseTo(Math.sqrt(Math.PI ** 2 / 8 - 1), 12);
    expect(thd("triangle")).toBeCloseTo(0.1212, 3);
  });
});
