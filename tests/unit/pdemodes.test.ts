import { describe, expect, it } from "vitest";
import { cosineCoeffs, dalembert, heatSolution, oddExt, pluck, profile, sineCoeffs, strike, waveModes } from "@/widgets/pdemodes";

describe("separation-of-variables numerics", () => {
  it("sine coefficients of the constant 1 are 4/(nπ) for odd n, 0 for even n", () => {
    const b = sineCoeffs(() => 1, 7);
    for (let n = 1; n <= 7; n++) expect(b[n]!).toBeCloseTo(n % 2 ? 4 / (n * Math.PI) : 0, 5);
  });

  it("cosine coefficients of x on [0,1]: a0 = 1, an = 2((-1)^n - 1)/(nπ)^2", () => {
    const a = cosineCoeffs((x) => x, 6);
    expect(a[0]!).toBeCloseTo(1, 6);
    for (let n = 1; n <= 6; n++) expect(a[n]!).toBeCloseTo((2 * ((-1) ** n - 1)) / (n * Math.PI) ** 2, 6);
  });

  it("a single-mode heat solution decays exactly like e^{-π² τ}", () => {
    const s = heatSolution((x) => Math.sin(Math.PI * x), "dirichlet", 20);
    for (const tau of [0, 0.05, 0.2]) expect(s.u(0.3, tau)).toBeCloseTo(Math.exp(-Math.PI * Math.PI * tau) * Math.sin(0.3 * Math.PI), 5);
  });

  it("the Dirichlet heat solution satisfies u_t = u_xx and the boundary conditions", () => {
    const s = heatSolution((x) => profile("hat", x), "dirichlet", 60);
    const h = 1e-3;
    for (const [x, tau] of [[0.3, 0.02], [0.7, 0.05]] as [number, number][]) {
      const ut = (s.u(x, tau + h) - s.u(x, tau - h)) / (2 * h);
      const uxx = (s.u(x + h, tau) - 2 * s.u(x, tau) + s.u(x - h, tau)) / (h * h);
      expect(ut - uxx).toBeCloseTo(0, 2);
    }
    expect(s.u(0, 0.1)).toBeCloseTo(0, 10);
    expect(s.u(1, 0.1)).toBeCloseTo(0, 10);
    expect(s.u(0.5, 0)).toBeCloseTo(1, 1);
  });

  it("insulated ends tend to the average; fixed ends tend to the straight line", () => {
    const ins = heatSolution((x) => profile("ramp", x), "insulated");
    expect(ins.u(0.1, 2)).toBeCloseTo(0.5, 6);
    expect(ins.steady(0.9)).toBeCloseTo(0.5, 6);
    const fix = heatSolution((x) => profile("uniform", x), "fixed", 60, 0.2, 0.8);
    expect(fix.u(0, 0.05)).toBeCloseTo(0.2, 10);
    expect(fix.u(1, 0.05)).toBeCloseTo(0.8, 10);
    expect(fix.u(0.25, 3)).toBeCloseTo(0.35, 6);
  });

  it("mode amplitudes decay at rate n²π²", () => {
    const s = heatSolution(() => 1, "dirichlet", 10);
    const m0 = s.modes(0);
    const m1 = s.modes(0.1);
    expect(m1[3]! / m0[3]!).toBeCloseTo(Math.exp(-9 * Math.PI * Math.PI * 0.1), 8);
  });

  it("odd extension is odd and 2-periodic", () => {
    const f = pluck(0.3);
    expect(oddExt(f, -0.2)).toBeCloseTo(-f(0.2), 12);
    expect(oddExt(f, 2.2)).toBeCloseTo(f(0.2), 12);
    expect(oddExt(f, 1.4)).toBeCloseTo(-f(0.6), 12);
  });

  it("mode sum and d'Alembert agree for a plucked string", () => {
    const f = pluck(0.3);
    const w = waveModes(f, () => 0, 200);
    for (const [x, tau] of [[0.2, 0.1], [0.5, 0.37], [0.8, 1.3]] as [number, number][]) {
      expect(w.u(x, tau)).toBeCloseTo(dalembert(f, x, tau).u, 2);
    }
    // After half a period the shape is flipped and mirrored: u(x, 1) = -f(1 - x).
    expect(w.u(0.3, 1)).toBeCloseTo(-f(0.7), 2);
    // Midpoint pluck: even modes vanish.
    const m = waveModes(pluck(0.5), () => 0, 6);
    expect(m.b[2]!).toBeCloseTo(0, 6);
    expect(m.b[1]!).toBeCloseTo(8 / (Math.PI * Math.PI), 5);
  });

  it("a struck string starts flat and gains velocity", () => {
    const w = waveModes(() => 0, strike(0.5, 0.2), 120);
    expect(w.u(0.5, 0)).toBeCloseTo(0, 10);
    const h = 1e-3;
    expect((w.u(0.5, h) - w.u(0.5, 0)) / h).toBeCloseTo(1, 1);
  });
});
