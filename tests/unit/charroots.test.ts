import { describe, expect, it } from "vitest";
import { charRoots, regime, solveIvp } from "@/widgets/charroots";

/** Residual a y'' + b y' + c y by central differences, plus the initial conditions. */
function check(a: number, b: number, c: number, y0: number, v0: number) {
  const { y } = solveIvp(a, b, c, y0, v0);
  const h = 1e-3;
  for (const t of [0.3, 1.1, 2.7]) {
    const d1 = (y(t + h) - y(t - h)) / (2 * h);
    const d2 = (y(t + h) - 2 * y(t) + y(t - h)) / (h * h);
    expect((a * d2 + b * d1 + c * y(t)) / Math.max(1, Math.abs(y(t)))).toBeCloseTo(0, 3);
  }
  expect(y(0)).toBeCloseTo(y0, 12);
  expect((y(h) - y(-h)) / (2 * h)).toBeCloseTo(v0, 5);
}

describe("characteristic roots", () => {
  it("classifies the three cases", () => {
    expect(charRoots(1, 3, 2)).toMatchObject({ kind: "distinct", r1: -2, r2: -1 });
    expect(charRoots(1, 2, 1)).toMatchObject({ kind: "repeated", r1: -1 });
    const z = charRoots(1, 2, 5);
    expect(z.kind).toBe("complex");
    expect(z.alpha).toBeCloseTo(-1, 12);
    expect(z.beta).toBeCloseTo(2, 12);
  });

  it("solves the IVP in every case", () => {
    check(1, 3, 2, 1, 0);
    check(1, 2, 1, 1, 2);
    check(1, 2, 5, -1, 3);
    check(2, 0, 8, 1, 1);
    check(1, -1, -6, 0.5, -0.2);
  });

  it("names the damping regimes", () => {
    expect(regime(1, 3, 1)).toBe("overdamped");
    expect(regime(1, 2, 1)).toBe("critically damped");
    expect(regime(1, 1, 1)).toBe("underdamped");
    expect(regime(1, 0, 4)).toMatch(/undamped/);
    expect(regime(1, -1, 4)).toMatch(/unstable/);
    expect(regime(1, 1, -2)).toMatch(/unstable/);
  });
});
