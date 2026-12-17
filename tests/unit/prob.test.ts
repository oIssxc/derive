import { describe, expect, it } from "vitest";
import {
  bayes,
  bivariateNormal,
  continuousDist,
  continuousRange,
  discreteDist,
  discreteRange,
  erf,
  exponentialCdf,
  gammaCdf,
  gammaFn,
  gammaPdf,
  histogram,
  momentsFromPmf,
  mulberry32,
  normalCdf,
  poissonPmf,
  roundCounts,
  sampleCorr,
  sampleCov,
  sampleVar,
  simpson,
  varOfSum,
  weibullCdf,
  weibullPdf,
  type ContinuousFamily,
  type ContinuousParams,
  type DiscreteParams,
} from "@/widgets/prob";

const DP: DiscreteParams = { n: 20, p: 0.3, lambda: 4, N: 50, K: 12 };
const CP: ContinuousParams = { mu: 1, sigma: 2, rate: 0.5, lo: -1, hi: 3, shape: 2.5, scale: 1.5, wShape: 1.7, wScale: 2 };

describe("Bayes", () => {
  it("matches the textbook rare-disease example", () => {
    // 1% prevalence, 90% sensitivity, 91% specificity: P(D|+) = 9/(9+89.1) ≈ 0.0917
    const r = bayes(0.01, 0.9, 0.91);
    expect(r.tp).toBeCloseTo(9, 10);
    expect(r.fp).toBeCloseTo(89.1, 10);
    expect(r.postPos).toBeCloseTo(9 / 98.1, 12);
    expect(r.postNeg).toBeCloseTo(1 / (1 + 900.9), 12);
    expect(r.tp + r.fn + r.fp + r.tn).toBeCloseTo(1000, 9);
  });
  it("posterior equals the Bayes formula", () => {
    const [p, se, sp] = [0.2, 0.75, 0.6];
    const r = bayes(p, se, sp);
    expect(r.postPos).toBeCloseTo((se * p) / (se * p + (1 - sp) * (1 - p)), 12);
  });
  it("rounded icon counts add to 1000", () => {
    const c = roundCounts(bayes(0.013, 0.87, 0.93));
    expect(c.tp + c.fn + c.fp + c.tn).toBe(1000);
  });
});

describe("special functions", () => {
  it("erf matches reference values to 1e-7", () => {
    const ref: [number, number][] = [
      [0, 0],
      [0.1, 0.1124629160182849],
      [0.5, 0.5204998778130465],
      [1, 0.8427007929497149],
      [2, 0.9953222650189527],
      [3, 0.9999779095030014],
      [3.5, 0.9999992569016276],
      [-1.3, -0.9340079449406524],
    ];
    for (const [x, v] of ref) expect(Math.abs(erf(x) - v)).toBeLessThan(1e-7);
  });
  it("normal CDF at 1.96 is 0.9750 and is symmetric", () => {
    expect(normalCdf(1.96)).toBeCloseTo(0.9750021048517795, 9);
    expect(normalCdf(0)).toBe(0.5);
    expect(normalCdf(-1) + normalCdf(1)).toBeCloseTo(1, 12);
    expect(normalCdf(-5)).toBeCloseTo(2.866515718791939e-7, 13);
    expect(normalCdf(7, 3, 2)).toBeCloseTo(normalCdf(2), 12);
  });
  it("gamma function at known points", () => {
    expect(gammaFn(5)).toBeCloseTo(24, 9);
    expect(gammaFn(0.5)).toBeCloseTo(Math.sqrt(Math.PI), 12);
  });
});

describe("discrete distributions", () => {
  it("binomial mean np and variance np(1-p) from the PMF", () => {
    const D = discreteDist("binomial", DP);
    const m = momentsFromPmf(D.pmf, 0, DP.n);
    expect(m.total).toBeCloseTo(1, 12);
    expect(m.mean).toBeCloseTo(20 * 0.3, 10);
    expect(m.variance).toBeCloseTo(20 * 0.3 * 0.7, 10);
    expect(D.mean).toBeCloseTo(m.mean, 10);
  });
  it("Poisson PMF sums to 1 with mean = variance = lambda", () => {
    let s = 0;
    for (let k = 0; k < 100; k++) s += poissonPmf(k, 7.5);
    expect(s).toBeCloseTo(1, 12);
    const m = momentsFromPmf((k) => poissonPmf(k, 7.5), 0, 100);
    expect(m.mean).toBeCloseTo(7.5, 10);
    expect(m.variance).toBeCloseTo(7.5, 9);
  });
  it("geometric mean 1/p and variance (1-p)/p^2", () => {
    const D = discreteDist("geometric", { ...DP, p: 0.25 });
    const m = momentsFromPmf(D.pmf, 1, 400);
    expect(m.mean).toBeCloseTo(4, 9);
    expect(m.variance).toBeCloseTo(12, 8);
  });
  it("hypergeometric PMF sums to 1 and has the stated moments", () => {
    const D = discreteDist("hypergeometric", { ...DP, n: 10 });
    const m = momentsFromPmf(D.pmf, D.kMin, D.kMax);
    expect(m.total).toBeCloseTo(1, 12);
    expect(m.mean).toBeCloseTo(10 * (12 / 50), 10);
    expect(m.variance).toBeCloseTo(D.variance, 10);
    expect(D.variance).toBeCloseTo(10 * 0.24 * 0.76 * (40 / 49), 12);
  });
  it("range probability over the whole support is 1; P(X=k) matches", () => {
    const D = discreteDist("binomial", { ...DP, n: 4, p: 0.5 });
    expect(discreteRange(D, 0, 4)).toBeCloseTo(1, 12);
    expect(discreteRange(D, 2, 2)).toBeCloseTo(6 / 16, 12);
    expect(discreteRange(D, 3, 1)).toBeCloseTo(14 / 16, 12);
  });
});

describe("continuous distributions", () => {
  const fams: ContinuousFamily[] = ["normal", "exponential", "uniform", "gamma", "weibull"];
  it("each PDF integrates to its CDF and has the stated mean and SD", () => {
    for (const f of fams) {
      const D = continuousDist(f, CP);
      const lo = f === "normal" ? CP.mu - 12 * CP.sigma : f === "uniform" ? CP.lo : 0;
      const hi = f === "uniform" ? CP.hi : D.mean + 30 * D.sd;
      const x0 = D.mean + 0.4 * D.sd;
      expect(simpson(D.pdf, lo, x0, 20000)).toBeCloseTo(D.cdf(x0), 6);
      expect(simpson(D.pdf, lo, hi, 40000)).toBeCloseTo(1, 6);
      const m = simpson((x) => x * D.pdf(x), lo, hi, 40000);
      const v = simpson((x) => (x - m) ** 2 * D.pdf(x), lo, hi, 40000);
      expect(m).toBeCloseTo(D.mean, 5);
      expect(Math.sqrt(v)).toBeCloseTo(D.sd, 5);
    }
  });
  it("normal: P(mu - 1.96 sigma < X < mu + 1.96 sigma) = 0.95", () => {
    const D = continuousDist("normal", CP);
    expect(continuousRange(D, 1 - 3.92, 1 + 3.92)).toBeCloseTo(0.95, 4);
  });
  it("exponential is memoryless: P(X > s + t | X > s) = P(X > t)", () => {
    const rate = 0.7;
    const S = (x: number) => 1 - exponentialCdf(x, rate);
    for (const [s, t] of [
      [1, 2],
      [0.3, 4],
      [5, 0.5],
    ] as const) {
      expect(S(s + t) / S(s)).toBeCloseTo(S(t), 12);
    }
  });
  it("gamma CDF with integer shape matches the Erlang closed form", () => {
    const k = 3;
    const th = 2;
    for (const x of [0.5, 2, 6, 15, 40]) {
      const y = x / th;
      const erlang = 1 - Math.exp(-y) * (1 + y + (y * y) / 2);
      expect(gammaCdf(x, k, th)).toBeCloseTo(erlang, 12);
    }
    // shape 1 is the exponential
    expect(gammaCdf(1.3, 1, 2)).toBeCloseTo(1 - Math.exp(-0.65), 12);
  });
  it("gamma CDF (non-integer shape, both series and continued-fraction branches) matches numeric integration", () => {
    for (const x of [0.4, 2, 5, 12]) {
      const num = simpson((t) => gammaPdf(t, 2.5, 1.5), 0, x, 20000);
      expect(gammaCdf(x, 2.5, 1.5)).toBeCloseTo(num, 7);
    }
  });
  it("Weibull CDF matches numeric integration; shape 1 is exponential", () => {
    for (const x of [0.5, 1.5, 4]) {
      expect(weibullCdf(x, 1.7, 2)).toBeCloseTo(simpson((t) => weibullPdf(t, 1.7, 2), 0, x, 20000), 6);
    }
    expect(weibullCdf(1.2, 1, 3)).toBeCloseTo(exponentialCdf(1.2, 1 / 3), 12);
  });
});

describe("seeded bivariate normal", () => {
  it("mulberry32 is deterministic", () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    for (let i = 0; i < 5; i++) expect(a()).toBe(b());
  });
  it("sample correlation of 5000 draws is within 0.03 of rho", () => {
    for (const rho of [-0.8, -0.3, 0, 0.5, 0.9]) {
      const s = bivariateNormal(5000, rho, 1.5, 0.7, 2024);
      expect(Math.abs(sampleCorr(s.x, s.y) - rho)).toBeLessThan(0.03);
      expect(sampleCov(s.x, s.y)).toBeCloseTo(rho * 1.5 * 0.7, 1);
    }
  });
  it("Var(X+Y) = sx^2 + sy^2 + 2 rho sx sy", () => {
    const [rho, sx, sy] = [0.6, 1.2, 0.8];
    const s = bivariateNormal(20000, rho, sx, sy, 7);
    const sum = s.x.map((v, i) => v + (s.y[i] ?? 0));
    const want = varOfSum(rho, sx, sy);
    expect(want).toBeCloseTo(1.44 + 0.64 + 2 * 0.6 * 0.96, 12);
    expect(Math.abs(sampleVar(sum) - want) / want).toBeLessThan(0.03);
  });
  it("histogram counts every in-range value once", () => {
    const h = histogram([0, 0.1, 0.5, 0.99, 1, 2, -1], 0, 1, 4);
    expect(h).toEqual([2, 0, 1, 2]);
  });
});
