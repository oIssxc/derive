import { describe, expect, it } from "vitest";
import { euler, lotkaVolterra, lvInvariant, rk4, rk4System } from "@/widgets/ode";

describe("ODE numerics", () => {
  it("Euler on y' = y with h = 1/2, two steps, gives 9/4", () => {
    const pts = euler((_t, y) => y, 0, 1, 0.5, 2);
    expect(pts.at(-1)?.[1]).toBeCloseTo(2.25, 12);
  });

  it("Euler's global error is first order: halving h roughly halves the error", () => {
    const err = (n: number) => Math.abs((euler((_t, y) => y, 0, 1, 1 / n, n).at(-1)?.[1] ?? 0) - Math.E);
    const ratio = err(100) / err(200);
    expect(ratio).toBeGreaterThan(1.9);
    expect(ratio).toBeLessThan(2.1);
  });

  it("RK4 matches the logistic solution", () => {
    const K = 10;
    const r = 0.8;
    const pts = rk4((_t, y) => r * y * (1 - y / K), 0, 1, 5, 200);
    const exact = K / (1 + 9 * Math.exp(-r * 5));
    expect(pts.at(-1)?.[1]).toBeCloseTo(exact, 6);
  });

  it("RK4 integrates backward in time too", () => {
    const pts = rk4((_t, y) => -y, 1, Math.exp(-1), 0, 100);
    expect(pts.at(-1)?.[1]).toBeCloseTo(1, 7);
  });

  it("Lotka–Volterra orbits keep the invariant (closed cycles)", () => {
    const [a, b, c, d] = [1, 0.5, 0.75, 0.25];
    const pts = rk4System(lotkaVolterra(a, b, c, d), 4, 1, 20, 4000);
    const v0 = lvInvariant(a, b, c, d, 4, 1);
    for (const [x, y] of pts) expect(lvInvariant(a, b, c, d, x, y)).toBeCloseTo(v0, 6);
  });
});
