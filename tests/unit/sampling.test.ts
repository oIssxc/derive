import { describe, expect, it } from "vitest";
import {
  chebyshevHalfWidth, ciCritical, emptyRun, experimentInfo, extendRun, histogram, intervalsFor, meanSd, mulberry32,
  normalCdf, normalInv, normalSamples, population, regIncBeta, sampleMeans, tCdf, tInv, zTestPower, type PopulationKind,
} from "@/widgets/sampling";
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

describe("seeded PRNG", () => {
  it("is deterministic and roughly uniform", () => {
    const a = mulberry32(42), b = mulberry32(42);
    for (let i = 0; i < 5; i++) expect(a()).toBe(b());
    const r = mulberry32(7);
    const xs = Array.from({ length: 20000 }, () => r());
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...xs)).toBeLessThan(1);
    const { mean, sd } = meanSd(xs);
    expect(mean).toBeCloseTo(0.5, 2);
    expect(sd).toBeCloseTo(1 / Math.sqrt(12), 2);
  });
});

describe("normal distribution", () => {
  it("matches table values", () => {
    expect(normalCdf(0)).toBeCloseTo(0.5, 7);
    expect(normalCdf(1.96)).toBeCloseTo(0.975, 4);
    expect(normalCdf(-1)).toBeCloseTo(0.158655, 5);
    expect(normalCdf(110, 100, 10)).toBeCloseTo(0.841345, 5);
    expect(normalInv(0.975)).toBeCloseTo(1.959964, 5);
    expect(normalInv(0.95)).toBeCloseTo(1.644854, 5);
    expect(normalInv(0.005)).toBeCloseTo(-2.575829, 5);
  });
});

describe("Student t", () => {
  it("I_x(a, b) has known closed forms", () => {
    expect(regIncBeta(0.3, 1, 1)).toBeCloseTo(0.3, 10); // uniform
    expect(regIncBeta(0.4, 2, 1)).toBeCloseTo(0.16, 10); // x^2
    expect(regIncBeta(0.5, 3.5, 3.5)).toBeCloseTo(0.5, 10); // symmetry
  });
  it("t CDF: df = 1 is Cauchy, large df approaches normal", () => {
    expect(tCdf(1, 1)).toBeCloseTo(0.75, 9);
    expect(tCdf(-2, 1)).toBeCloseTo(0.5 + Math.atan(-2) / Math.PI, 9);
    expect(tCdf(1.96, 1e6)).toBeCloseTo(normalCdf(1.96), 5);
  });
  it("inverts to table quantiles", () => {
    expect(tInv(0.975, 9)).toBeCloseTo(2.262, 3);
    expect(tInv(0.95, 20)).toBeCloseTo(1.725, 3);
    expect(tInv(0.995, 4)).toBeCloseTo(4.604, 3);
    expect(tInv(0.025, 9)).toBeCloseTo(-2.262, 3);
    expect(ciCritical("t", 0.95, 10)).toBeCloseTo(2.262, 3);
    expect(ciCritical("z", 0.95, 10)).toBeCloseTo(1.96, 3);
  });
});

describe("central limit theorem", () => {
  it.each(["uniform", "exponential", "bimodal", "bernoulli"] as PopulationKind[])("%s: sample means have mean μ and SD σ/√n", (kind) => {
    const pop = population(kind);
    const n = 10;
    const { mean, sd } = meanSd(sampleMeans(pop, n, 5000, mulberry32(2024)));
    expect(Math.abs(mean - pop.mu)).toBeLessThan(0.05 * pop.sigma);
    expect(Math.abs(sd / (pop.sigma / Math.sqrt(n)) - 1)).toBeLessThan(0.05);
  });
  it("population moments are right (exponential mean 2: σ = 2; Bernoulli 0.3: σ² = 0.21)", () => {
    expect(population("exponential").sigma).toBe(2);
    expect(population("bernoulli").sigma ** 2).toBeCloseTo(0.21, 12);
    const pop = population("bimodal");
    const { mean, sd } = meanSd(sampleMeans(pop, 1, 40000, mulberry32(5)));
    expect(mean).toBeCloseTo(pop.mu, 1);
    expect(sd / pop.sigma).toBeCloseTo(1, 1);
  });
  it("histogram densities integrate to 1", () => {
    const h = histogram(sampleMeans(population("uniform"), 4, 2000, mulberry32(3)), 0, 10, 25);
    expect(h.reduce((s, b) => s + b.density * (b.x1 - b.x0), 0)).toBeCloseTo(1, 10);
    expect(h.reduce((s, b) => s + b.count, 0)).toBe(2000);
  });
});

describe("confidence intervals", () => {
  it("2000 seeded 95% t-intervals cover μ about 95% of the time", () => {
    const mu = 500, sigma = 10;
    const samples = normalSamples(2000, 10, mu, sigma, mulberry32(11));
    const ivs = intervalsFor(samples, 10, 0.95, "t", mu, sigma);
    const cov = ivs.filter((iv) => iv.covers).length / ivs.length;
    expect(cov).toBeGreaterThan(0.93);
    expect(cov).toBeLessThan(0.97);
  });
  it("z-intervals with known σ have width 2 z σ/√n", () => {
    const samples = normalSamples(3, 25, 0, 4, mulberry32(1));
    for (const iv of intervalsFor(samples, 25, 0.95, "z", 0, 4)) expect(iv.hi - iv.lo).toBeCloseTo((2 * 1.959964 * 4) / 5, 4);
  });
});

describe("law of large numbers", () => {
  it("running means converge and stay inside the 95% Chebyshev band", () => {
    for (const e of ["coin", "die"] as const) {
      const info = experimentInfo(e);
      const run = extendRun(emptyRun(), 100000, e, mulberry32(99));
      expect(run.n).toBe(100000);
      expect(run.path[run.path.length - 1]!.n).toBe(100000);
      expect(Math.abs(run.sum / run.n - info.mu)).toBeLessThan(chebyshevHalfWidth(info.sigma, run.n, 0.95));
    }
  });
  it("extending a run continues it", () => {
    const a = extendRun(extendRun(emptyRun(), 50, "die", mulberry32(4)), 50, "die", mulberry32(5));
    expect(a.n).toBe(100);
    expect(a.path.map((p) => p.n)).toEqual(Array.from({ length: 100 }, (_, i) => i + 1));
    expect(chebyshevHalfWidth(1, 100, 0.75)).toBeCloseTo(0.2, 12); // k = 2
  });
});

describe("power of the z test", () => {
  it("one-sided α = 0.05, δ/(σ/√n) = 2.5 gives power 0.804", () => {
    const r = zTestPower({ alpha: 0.05, delta: 2.5, sigma: 4, n: 16, sided: "one" });
    expect(r.d).toBeCloseTo(2.5, 12);
    expect(r.zCrit).toBeCloseTo(1.645, 3);
    expect(r.power).toBeCloseTo(0.804, 3); // Φ(2.5 - 1.645) = Φ(0.855)
    expect(r.beta + r.power).toBeCloseTo(1, 12);
  });
  it("two-sided case and δ = 0 gives power α", () => {
    // α = 0.05, d = 3: 1 - Φ(1.96 - 3) + Φ(-4.96) = Φ(1.04) + ≈0 = 0.8508
    expect(zTestPower({ alpha: 0.05, delta: 3, sigma: 1, n: 1, sided: "two" }).power).toBeCloseTo(0.8508, 3);
    expect(zTestPower({ alpha: 0.05, delta: 0, sigma: 2, n: 9, sided: "two" }).power).toBeCloseTo(0.05, 6);
    expect(zTestPower({ alpha: 0.1, delta: 0, sigma: 2, n: 9, sided: "one" }).power).toBeCloseTo(0.1, 6);
  });
});
