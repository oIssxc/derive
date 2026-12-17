import { describe, expect, it } from "vitest";
import { acPower, cAbs, cArg, cDiv, cMul, correctionCapacitor, fromPolar, phasorSum, polarText, rad, rectText, sinusoid } from "@/widgets/phasor";

describe("complex arithmetic", () => {
  it("multiplies and divides", () => {
    expect(cMul([3, 4], [1, -2])).toEqual([11, -2]);
    const q = cDiv([11, -2], [1, -2]);
    expect(q[0]).toBeCloseTo(3, 12);
    expect(q[1]).toBeCloseTo(4, 12);
    expect(() => cDiv([1, 0], [0, 0])).toThrow();
  });
  it("converts to and from polar", () => {
    expect(cAbs([3, 4])).toBe(5);
    expect(cArg([-1, 1])).toBeCloseTo((3 * Math.PI) / 4, 12);
    const z = fromPolar(2, Math.PI / 2);
    expect(z[0]).toBeCloseTo(0, 12);
    expect(z[1]).toBeCloseTo(2, 12);
  });
  it("formats with j and angles in degrees", () => {
    expect(rectText([3, -4])).toBe("3 − 4j");
    expect(rectText([0, 2.5])).toBe("2.5j");
    expect(polarText([3, 4])).toBe("5∠53.1°");
  });
});

describe("phasors", () => {
  it("adds same-frequency sinusoids as phasors", () => {
    // 3cos(wt) + 4cos(wt - 90°) = 5cos(wt - 53.13°)
    const S = phasorSum([fromPolar(3, 0), fromPolar(4, rad(-90))]);
    expect(cAbs(S)).toBeCloseTo(5, 12);
    for (const t of [0, 0.3, 1.7]) {
      expect(sinusoid(S, 2, t)).toBeCloseTo(3 * Math.cos(2 * t) + 4 * Math.cos(2 * t - Math.PI / 2), 12);
    }
  });
});

describe("AC power", () => {
  it("computes complex power for an RL load", () => {
    const p = acPower(120, [8, 6]); // |Z| = 10, I = 12 A rms
    expect(cAbs(p.I)).toBeCloseTo(12, 12);
    expect(p.P).toBeCloseTo(1152, 9);
    expect(p.Q).toBeCloseTo(864, 9);
    expect(p.mag).toBeCloseTo(1440, 9);
    expect(p.pf).toBeCloseTo(0.8, 12);
    expect(p.lagging).toBe(true);
  });
  it("sizes a power-factor correction capacitor", () => {
    const C = correctionCapacitor(1152, 864, 120, 60, 1);
    expect(C).toBeCloseTo(864 / (2 * Math.PI * 60 * 120 * 120), 15);
    expect(correctionCapacitor(1000, 0, 120, 60, 0.9)).toBe(0);
  });
});
