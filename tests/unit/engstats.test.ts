import { describe, expect, it } from "vitest";
import {
  arl,
  bpskBer,
  componentR,
  dividerLinearSd,
  dividerVout,
  fractionOutside,
  histogram,
  kOfNR,
  linearFit,
  mttf,
  mulberry32,
  normalCdf,
  parallelR,
  pChartLimits,
  pSignalProb,
  qfunc,
  regressionDataset,
  resistorSd,
  runningPi,
  sampleSd,
  seriesR,
  simulateBpsk,
  simulateDivider,
  simulateXbar,
  systemR,
  throwDarts,
  xbarSignalProb,
} from "@/widgets/engstats";

describe("seeded PRNG", () => {
  it("is deterministic and uniform-ish", () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    const xs = Array.from({ length: 20000 }, () => a());
    expect(xs.slice(0, 5)).toEqual(Array.from({ length: 5 }, () => b()));
    const m = xs.reduce((s, x) => s + x, 0) / xs.length;
    expect(m).toBeCloseTo(0.5, 2);
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...xs)).toBeLessThan(1);
  });
});

describe("least squares", () => {
  it("fits a known data set exactly: slope 0.6, intercept 2.2", () => {
    const f = linearFit([
      { x: 1, y: 2 },
      { x: 2, y: 4 },
      { x: 3, y: 5 },
      { x: 4, y: 4 },
      { x: 5, y: 5 },
    ]);
    expect(f.slope).toBeCloseTo(0.6, 12);
    expect(f.intercept).toBeCloseTo(2.2, 12);
    // SSE = 2.4, SST = 6 → R² = 0.6, s = √(2.4/3)
    expect(f.r2).toBeCloseTo(0.6, 12);
    expect(f.r).toBeCloseTo(Math.sqrt(0.6), 12);
    expect(f.s).toBeCloseTo(Math.sqrt(0.8), 12);
    expect(f.residuals.reduce((a, e) => a + e, 0)).toBeCloseTo(0, 12);
  });

  it("recovers a perfect line and gives r = −1 for a falling one", () => {
    const f = linearFit([0, 1, 2, 3].map((x) => ({ x, y: 5 - 2 * x })));
    expect(f.slope).toBeCloseTo(-2, 12);
    expect(f.intercept).toBeCloseTo(5, 12);
    expect(f.r).toBeCloseTo(-1, 12);
    expect(f.s).toBeCloseTo(0, 12);
  });

  it("thermistor data is strongly linear; one outlier wrecks the fit", () => {
    const good = linearFit(regressionDataset("thermistor"));
    expect(good.slope).toBeLessThan(-0.02);
    expect(good.slope).toBeGreaterThan(-0.025);
    expect(good.r2).toBeGreaterThan(0.99);
    const bad = linearFit(regressionDataset("outlier"));
    expect(bad.r2).toBeLessThan(0.7);
    expect(bad.s).toBeGreaterThan(5 * good.s);
  });
});

describe("normal distribution and Q function", () => {
  it("matches table values", () => {
    expect(qfunc(0)).toBeCloseTo(0.5, 7);
    expect(qfunc(1)).toBeCloseTo(0.1587, 4);
    expect(qfunc(2)).toBeCloseTo(0.02275, 5);
    expect(qfunc(3)).toBeCloseTo(0.0013499, 6);
    expect(normalCdf(1.96)).toBeCloseTo(0.975, 4);
    expect(normalCdf(-1) + qfunc(-1)).toBeCloseTo(1, 7);
  });

  it("BPSK BER at 9.6 dB is about 1e-5", () => {
    const ber = bpskBer(9.6);
    expect(ber).toBeGreaterThan(0.8e-5);
    expect(ber).toBeLessThan(1.2e-5);
    expect(bpskBer(0)).toBeCloseTo(0.0786, 3);
  });

  it("simulated BER agrees with Q(√(2Eb/N0))", () => {
    const sim = simulateBpsk(4, 200000, 7);
    const th = bpskBer(4); // ≈ 0.0125
    expect(Math.abs(sim.ber - th) / th).toBeLessThan(0.05);
    expect(sim.plus.length + sim.minus.length).toBe(200000);
  });
});

describe("control charts", () => {
  it("in-control ARL of a 3σ chart is about 370", () => {
    expect(arl(xbarSignalProb(0, 5))).toBeCloseTo(370.4, 0);
  });

  it("a 1σ shift with n = 5 is caught in a few subgroups", () => {
    // P(signal) = Φ(−3−√5) + Q(3−√5) ≈ 0.2225 → ARL ≈ 4.5
    expect(arl(xbarSignalProb(1, 5))).toBeCloseTo(4.5, 1);
  });

  it("simulated in-control chart rarely signals, a shifted one often does", () => {
    const ic = simulateXbar({ n: 5, count: 4000, shift: 0, shiftAt: 0, seed: 3 });
    const rate = ic.points.filter((p) => p.out).length / 4000;
    expect(rate).toBeLessThan(0.006);
    const oc = simulateXbar({ n: 5, count: 4000, shift: 2, shiftAt: 0, seed: 3 });
    const rate2 = oc.points.filter((p) => p.out).length / 4000;
    expect(Math.abs(rate2 - xbarSignalProb(2, 5))).toBeLessThan(0.03);
  });

  it("p-chart limits and signal probability", () => {
    const L = pChartLimits(0.1, 100);
    expect(L.ucl).toBeCloseTo(0.19, 10);
    expect(L.lcl).toBeCloseTo(0.01, 10);
    const p0 = pSignalProb(0.1, 100, 0.1);
    expect(p0).toBeGreaterThan(0);
    expect(p0).toBeLessThan(0.01);
    expect(pSignalProb(0.1, 100, 0.2)).toBeGreaterThan(0.3);
  });
});

describe("reliability", () => {
  it("series and parallel formulas", () => {
    expect(seriesR([0.9, 0.8, 0.95])).toBeCloseTo(0.684, 12);
    expect(parallelR([0.9, 0.8])).toBeCloseTo(0.98, 12);
    expect(systemR("series", 3, 0.9)).toBeCloseTo(0.729, 12);
    expect(systemR("parallel", 3, 0.9)).toBeCloseTo(0.999, 12);
    // 2-out-of-3: 3r²(1−r) + r³
    expect(kOfNR(2, 3, 0.9)).toBeCloseTo(3 * 0.81 * 0.1 + 0.729, 12);
    expect(kOfNR(1, 4, 0.7)).toBeCloseTo(systemR("parallel", 4, 0.7), 12);
    expect(kOfNR(4, 4, 0.7)).toBeCloseTo(systemR("series", 4, 0.7), 12);
  });

  it("MTTF: single exponential 1/λ, series of n is 1/(nλ), parallel pair 3/(2λ)", () => {
    const lambda = 0.002;
    const one = mttf((t) => componentR(t, lambda), 1 / lambda);
    expect(one).toBeCloseTo(1 / lambda, 2);
    const ser = mttf((t) => systemR("series", 3, componentR(t, lambda)), 1 / lambda);
    expect(ser).toBeCloseTo(1 / (3 * lambda), 2);
    const par = mttf((t) => systemR("parallel", 2, componentR(t, lambda)), 1 / lambda);
    expect(par).toBeCloseTo(3 / (2 * lambda), 2);
  });

  it("Weibull MTTF = Γ(1 + 1/β)/λ (β = 2 → √π/2 / λ)", () => {
    const lambda = 0.01;
    expect(mttf((t) => componentR(t, lambda, 2), 1 / lambda)).toBeCloseTo(Math.sqrt(Math.PI) / 2 / lambda, 2);
  });
});

describe("Monte Carlo", () => {
  it("π estimate is within a few standard errors", () => {
    const d = throwDarts(100000, 11);
    const est = runningPi(d.inside);
    const last = est[est.length - 1] ?? 0;
    expect(Math.abs(last - Math.PI)).toBeLessThan(3 * 4 * Math.sqrt((Math.PI / 4) * (1 - Math.PI / 4) / 100000));
  });

  it("Monte Carlo SD of a divider is within 5% of the linearized prediction (small tolerances)", () => {
    for (const dist of ["uniform", "normal"] as const) {
      const o = { vin: 5, r1: 10000, r2: 4700, tol1: 0.01, tol2: 0.01, dist, n: 40000, seed: 5 };
      const v = simulateDivider(o);
      const lin = dividerLinearSd(5, 10000, 4700, resistorSd(10000, 0.01, dist), resistorSd(4700, 0.01, dist));
      expect(Math.abs(sampleSd(v) - lin) / lin).toBeLessThan(0.05);
    }
  });

  it("divider nominal value, spec-window fraction and histogram bookkeeping", () => {
    expect(dividerVout(5, 10000, 10000)).toBeCloseTo(2.5, 12);
    expect(fractionOutside([1, 2, 3, 4], 1.5, 3.5)).toBeCloseTo(0.5, 12);
    const h = histogram([0.1, 0.2, 0.9, 1], 0, 1, 2);
    expect(h.counts).toEqual([2, 2]);
    expect(h.density.reduce((a, d) => a + d * h.width, 0)).toBeCloseTo(1, 12);
  });
});
