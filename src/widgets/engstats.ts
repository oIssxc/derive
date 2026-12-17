/**
 * Probability & statistics numerics for the engineering-stats widgets
 * (RegressionFit, ControlChart, NoiseBer, ReliabilityBlocks, MonteCarloSim).
 * Pure and deterministic: all randomness comes from a seeded PRNG.
 */

// ---------------------------------------------------------------------------
// Seeded randomness
// ---------------------------------------------------------------------------

export type Rng = () => number;

/** mulberry32: a tiny 32-bit seeded PRNG returning uniforms in [0, 1). */
export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Standard normal sampler (Box-Muller) driven by `rng`. */
export function normalSampler(rng: Rng): () => number {
  let spare: number | null = null;
  return () => {
    if (spare !== null) {
      const s = spare;
      spare = null;
      return s;
    }
    let u = 0;
    while (u <= 1e-300) u = rng();
    const v = rng();
    const r = Math.sqrt(-2 * Math.log(u));
    spare = r * Math.sin(2 * Math.PI * v);
    return r * Math.cos(2 * Math.PI * v);
  };
}

// ---------------------------------------------------------------------------
// Normal distribution
// ---------------------------------------------------------------------------

/** Complementary error function, fractional error < 1.2e-7 (Numerical Recipes erfcc). */
export function erfc(x: number): number {
  const z = Math.abs(x);
  const t = 1 / (1 + 0.5 * z);
  const r =
    t *
    Math.exp(
      -z * z -
        1.26551223 +
        t *
          (1.00002368 +
            t *
              (0.37409196 +
                t *
                  (0.09678418 +
                    t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))),
    );
  return x >= 0 ? r : 2 - r;
}

/** Standard normal CDF Φ(x). */
export function normalCdf(x: number): number {
  return 0.5 * erfc(-x / Math.SQRT2);
}

/** Gaussian tail Q(x) = 1 − Φ(x). */
export function qfunc(x: number): number {
  return 0.5 * erfc(x / Math.SQRT2);
}

export function normalPdf(x: number, mu = 0, sigma = 1): number {
  const z = (x - mu) / sigma;
  return Math.exp(-0.5 * z * z) / (sigma * Math.sqrt(2 * Math.PI));
}

// ---------------------------------------------------------------------------
// Descriptive statistics and histograms
// ---------------------------------------------------------------------------

export function mean(xs: readonly number[]): number {
  if (xs.length === 0) return NaN;
  let s = 0;
  for (const x of xs) s += x;
  return s / xs.length;
}

/** Sample standard deviation (n − 1 denominator). */
export function sampleSd(xs: readonly number[]): number {
  const n = xs.length;
  if (n < 2) return NaN;
  const m = mean(xs);
  let s = 0;
  for (const x of xs) s += (x - m) ** 2;
  return Math.sqrt(s / (n - 1));
}

export interface Histogram {
  lo: number;
  hi: number;
  width: number;
  counts: number[];
  /** counts / (N · width): comparable to a density. */
  density: number[];
}

/** Equal-width histogram on [lo, hi]; values outside are dropped. */
export function histogram(xs: readonly number[], lo: number, hi: number, bins: number): Histogram {
  const width = (hi - lo) / bins;
  const counts = new Array<number>(bins).fill(0);
  for (const x of xs) {
    if (x < lo || x > hi) continue;
    const i = Math.min(bins - 1, Math.floor((x - lo) / width));
    counts[i] = (counts[i] ?? 0) + 1;
  }
  const N = Math.max(1, xs.length);
  return { lo, hi, width, counts, density: counts.map((c) => c / (N * width)) };
}

// ---------------------------------------------------------------------------
// Least-squares regression
// ---------------------------------------------------------------------------

export interface Pt {
  x: number;
  y: number;
}

export interface LinearFit {
  slope: number;
  intercept: number;
  /** Pearson correlation coefficient. */
  r: number;
  r2: number;
  /** Residual standard deviation s = sqrt(SSE / (n − 2)). */
  s: number;
  residuals: number[];
  n: number;
}

/** Ordinary least squares y ≈ b0 + b1 x. */
export function linearFit(pts: readonly Pt[]): LinearFit {
  const n = pts.length;
  const mx = mean(pts.map((p) => p.x));
  const my = mean(pts.map((p) => p.y));
  let sxx = 0;
  let sxy = 0;
  let syy = 0;
  for (const p of pts) {
    sxx += (p.x - mx) ** 2;
    sxy += (p.x - mx) * (p.y - my);
    syy += (p.y - my) ** 2;
  }
  const slope = sxx > 0 ? sxy / sxx : 0;
  const intercept = my - slope * mx;
  const residuals = pts.map((p) => p.y - (intercept + slope * p.x));
  const sse = residuals.reduce((a, e) => a + e * e, 0);
  const r = sxx > 0 && syy > 0 ? sxy / Math.sqrt(sxx * syy) : 0;
  return {
    slope,
    intercept,
    r,
    r2: syy > 0 ? 1 - sse / syy : 0,
    s: n > 2 ? Math.sqrt(sse / (n - 2)) : NaN,
    residuals,
    n,
  };
}

export type RegressionDataset = "thermistor" | "random" | "outlier";

/**
 * Thermistor calibration: an NTC thermistor in a divider gives a sensor
 * voltage that falls almost linearly with temperature over 0..80 °C
 * (about −22 mV/°C around 2.5 V), plus a little measurement noise.
 */
const THERMISTOR: Pt[] = [
  { x: 0, y: 3.38 },
  { x: 10, y: 3.17 },
  { x: 20, y: 2.92 },
  { x: 30, y: 2.71 },
  { x: 40, y: 2.47 },
  { x: 50, y: 2.27 },
  { x: 60, y: 2.03 },
  { x: 70, y: 1.83 },
  { x: 80, y: 1.58 },
];

export function regressionDataset(kind: RegressionDataset, seed = 1): Pt[] {
  if (kind === "thermistor") return THERMISTOR.map((p) => ({ ...p }));
  if (kind === "outlier") {
    const pts = THERMISTOR.map((p) => ({ ...p }));
    // One bad reading at the hot end (a loose connector).
    pts[pts.length - 1] = { x: 80, y: 3.1 };
    return pts;
  }
  const rng = mulberry32(seed);
  const z = normalSampler(rng);
  const out: Pt[] = [];
  const b1 = -0.04 + 0.03 * rng();
  const b0 = 2.4 + 0.8 * rng();
  for (let i = 0; i < 10; i++) {
    const x = Math.round(5 + 70 * rng());
    out.push({ x, y: Math.round((b0 + b1 * x + 0.15 * z()) * 100) / 100 });
  }
  return out.sort((a, b) => a.x - b.x);
}

// ---------------------------------------------------------------------------
// Control charts
// ---------------------------------------------------------------------------

export interface ChartPoint {
  i: number;
  value: number;
  out: boolean;
}

export interface ControlChartData {
  center: number;
  ucl: number;
  lcl: number;
  points: ChartPoint[];
}

/**
 * X-bar chart: process mean mu, SD sigma, subgroups of size n. From subgroup
 * index `shiftAt` (0-based) on, the process mean moves by `shift`·sigma.
 */
export function simulateXbar(opts: {
  mu?: number;
  sigma?: number;
  n: number;
  count: number;
  shift: number;
  shiftAt: number;
  seed: number;
}): ControlChartData {
  const { mu = 10, sigma = 0.2, n, count, shift, shiftAt, seed } = opts;
  const z = normalSampler(mulberry32(seed));
  const se = sigma / Math.sqrt(n);
  const ucl = mu + 3 * se;
  const lcl = mu - 3 * se;
  const points: ChartPoint[] = [];
  for (let i = 0; i < count; i++) {
    const m = mu + (i >= shiftAt ? shift * sigma : 0);
    let s = 0;
    for (let j = 0; j < n; j++) s += m + sigma * z();
    const value = s / n;
    points.push({ i, value, out: value > ucl || value < lcl });
  }
  return { center: mu, ucl, lcl, points };
}

/** p-chart limits for a nominal fraction defective p0 and subgroup size n (LCL clipped at 0). */
export function pChartLimits(p0: number, n: number): { center: number; ucl: number; lcl: number; sigma: number } {
  const sigma = Math.sqrt((p0 * (1 - p0)) / n);
  return { center: p0, ucl: p0 + 3 * sigma, lcl: Math.max(0, p0 - 3 * sigma), sigma };
}

/** Shifted fraction defective: p0 + shift·sigma_p, kept inside (0, 1). */
export function shiftedP(p0: number, n: number, shift: number): number {
  const { sigma } = pChartLimits(p0, n);
  return Math.min(0.999, Math.max(0.001, p0 + shift * sigma));
}

export function simulateP(opts: { p0: number; n: number; count: number; shift: number; shiftAt: number; seed: number }): ControlChartData {
  const { p0, n, count, shift, shiftAt, seed } = opts;
  const rng = mulberry32(seed);
  const { center, ucl, lcl } = pChartLimits(p0, n);
  const p1 = shiftedP(p0, n, shift);
  const points: ChartPoint[] = [];
  for (let i = 0; i < count; i++) {
    const p = i >= shiftAt ? p1 : p0;
    let d = 0;
    for (let j = 0; j < n; j++) if (rng() < p) d++;
    const value = d / n;
    points.push({ i, value, out: value > ucl || value < lcl });
  }
  return { center, ucl, lcl, points };
}

/** P(one subgroup mean falls outside ±3σ/√n limits) when the mean has shifted by delta·σ. */
export function xbarSignalProb(delta: number, n: number): number {
  const d = delta * Math.sqrt(n);
  return normalCdf(-3 - d) + qfunc(3 - d);
}

export function logChoose(n: number, k: number): number {
  let s = 0;
  for (let i = 1; i <= k; i++) s += Math.log((n - k + i) / i);
  return s;
}

export function binomPmf(n: number, k: number, p: number): number {
  if (k < 0 || k > n) return 0;
  if (p <= 0) return k === 0 ? 1 : 0;
  if (p >= 1) return k === n ? 1 : 0;
  return Math.exp(logChoose(n, k) + k * Math.log(p) + (n - k) * Math.log(1 - p));
}

/** Exact binomial P(signal) on a p chart with nominal p0 when the true fraction is p. */
export function pSignalProb(p0: number, n: number, p: number): number {
  const { ucl, lcl } = pChartLimits(p0, n);
  let inside = 0;
  for (let k = 0; k <= n; k++) {
    const f = k / n;
    if (f <= ucl && f >= lcl) inside += binomPmf(n, k, p);
  }
  return Math.max(0, 1 - inside);
}

/** Average run length = 1 / P(signal) (Infinity if no signal is possible). */
export function arl(pSignal: number): number {
  return pSignal > 0 ? 1 / pSignal : Infinity;
}

// ---------------------------------------------------------------------------
// BPSK over AWGN
// ---------------------------------------------------------------------------

export function dbToLinear(db: number): number {
  return 10 ** (db / 10);
}

/** Noise SD for unit-energy BPSK symbols (±1) at a given Eb/N0 (linear): σ² = N0/2 = 1/(2 Eb/N0). */
export function bpskSigma(ebn0Lin: number): number {
  return Math.sqrt(1 / (2 * ebn0Lin));
}

/** Theoretical BPSK bit error rate Q(√(2 Eb/N0)). */
export function bpskBer(ebn0Db: number): number {
  return qfunc(Math.sqrt(2 * dbToLinear(ebn0Db)));
}

export interface BpskSim {
  /** Received samples for transmitted +1 and −1. */
  plus: number[];
  minus: number[];
  errors: number;
  n: number;
  ber: number;
}

/** Send n random ±1 symbols through AWGN, detect with threshold 0. */
export function simulateBpsk(ebn0Db: number, n: number, seed: number): BpskSim {
  const rng = mulberry32(seed);
  const z = normalSampler(rng);
  const sigma = bpskSigma(dbToLinear(ebn0Db));
  const plus: number[] = [];
  const minus: number[] = [];
  let errors = 0;
  for (let i = 0; i < n; i++) {
    const bit = rng() < 0.5 ? 1 : -1;
    const y = bit + sigma * z();
    if (bit > 0) {
      plus.push(y);
      if (y < 0) errors++;
    } else {
      minus.push(y);
      if (y >= 0) errors++;
    }
  }
  return { plus, minus, errors, n, ber: errors / n };
}

// ---------------------------------------------------------------------------
// Reliability
// ---------------------------------------------------------------------------

export type ReliabilityMode = "series" | "parallel" | "kofn";

/** Weibull component reliability exp(−(λ t)^β); β = 1 is the exponential case. */
export function componentR(t: number, lambda: number, beta = 1): number {
  if (t <= 0) return 1;
  return Math.exp(-((lambda * t) ** beta));
}

export function seriesR(rs: readonly number[]): number {
  return rs.reduce((a, r) => a * r, 1);
}

export function parallelR(rs: readonly number[]): number {
  return 1 - rs.reduce((a, r) => a * (1 - r), 1);
}

/** k-out-of-n system with identical components of reliability r. */
export function kOfNR(k: number, n: number, r: number): number {
  let s = 0;
  for (let i = k; i <= n; i++) s += binomPmf(n, i, r);
  return Math.min(1, s);
}

/** System reliability of n identical components. */
export function systemR(mode: ReliabilityMode, n: number, r: number, k = Math.ceil(n / 2)): number {
  if (mode === "series") return r ** n;
  if (mode === "parallel") return 1 - (1 - r) ** n;
  return kOfNR(k, n, r);
}

/**
 * MTTF = ∫₀^∞ R(t) dt by composite Simpson's rule, stopping where R is
 * negligible. `scale` is a time scale (e.g. 1/λ) used to pick the range.
 */
export function mttf(R: (t: number) => number, scale: number, steps = 20000): number {
  let T = scale;
  while (R(T) > 1e-10 && T < scale * 1e4) T *= 2;
  const h = T / steps;
  let s = R(0) + R(T);
  for (let i = 1; i < steps; i++) s += (i % 2 ? 4 : 2) * R(i * h);
  return (s * h) / 3;
}

// ---------------------------------------------------------------------------
// Monte Carlo
// ---------------------------------------------------------------------------

export interface Darts {
  xs: number[];
  ys: number[];
  /** inside[i]: dart i landed in the quarter circle x² + y² ≤ 1. */
  inside: boolean[];
}

export function throwDarts(n: number, seed: number): Darts {
  const rng = mulberry32(seed);
  const xs: number[] = [];
  const ys: number[] = [];
  const inside: boolean[] = [];
  for (let i = 0; i < n; i++) {
    const x = rng();
    const y = rng();
    xs.push(x);
    ys.push(y);
    inside.push(x * x + y * y <= 1);
  }
  return { xs, ys, inside };
}

/** Running estimate 4·(hits / N) after each dart. */
export function runningPi(inside: readonly boolean[]): number[] {
  const out: number[] = [];
  let hits = 0;
  inside.forEach((h, i) => {
    if (h) hits++;
    out.push((4 * hits) / (i + 1));
  });
  return out;
}

/** Standard error of the π estimate after N darts: 4·√(p(1−p)/N), p = π/4. */
export function piStdErr(N: number): number {
  const p = Math.PI / 4;
  return 4 * Math.sqrt((p * (1 - p)) / N);
}

export type TolDist = "uniform" | "normal";

/**
 * SD of a resistor with relative tolerance `tol` (e.g. 0.05).
 * Uniform on ±tol: σ = tol·R/√3. Normal: the tolerance is the ±3σ band.
 */
export function resistorSd(R: number, tol: number, dist: TolDist): number {
  return dist === "uniform" ? (tol * R) / Math.sqrt(3) : (tol * R) / 3;
}

export function dividerVout(vin: number, r1: number, r2: number): number {
  return (vin * r2) / (r1 + r2);
}

/** First-order (linearized) propagation: σ_V² = (∂V/∂R1 σ1)² + (∂V/∂R2 σ2)². */
export function dividerLinearSd(vin: number, r1: number, r2: number, sd1: number, sd2: number): number {
  const d = (r1 + r2) ** 2;
  const dR1 = (-vin * r2) / d;
  const dR2 = (vin * r1) / d;
  return Math.sqrt((dR1 * sd1) ** 2 + (dR2 * sd2) ** 2);
}

export interface DividerOpts {
  vin: number;
  r1: number;
  r2: number;
  tol1: number;
  tol2: number;
  dist: TolDist;
  n: number;
  seed: number;
}

/** Monte Carlo samples of Vout with random resistor values. */
export function simulateDivider(o: DividerOpts): number[] {
  const rng = mulberry32(o.seed);
  const z = normalSampler(rng);
  const draw = (R: number, tol: number) =>
    o.dist === "uniform" ? R * (1 + tol * (2 * rng() - 1)) : R + resistorSd(R, tol, "normal") * z();
  const out: number[] = [];
  for (let i = 0; i < o.n; i++) out.push(dividerVout(o.vin, draw(o.r1, o.tol1), draw(o.r2, o.tol2)));
  return out;
}

export function fractionOutside(xs: readonly number[], lo: number, hi: number): number {
  if (xs.length === 0) return 0;
  let c = 0;
  for (const x of xs) if (x < lo || x > hi) c++;
  return c / xs.length;
}

// ---------------------------------------------------------------------------
// Plot helpers (pure)
// ---------------------------------------------------------------------------

/** Linear map from [d0, d1] to [r0, r1]. */
export function scale(d0: number, d1: number, r0: number, r1: number): (v: number) => number {
  const k = d1 === d0 ? 0 : (r1 - r0) / (d1 - d0);
  return (v) => r0 + (v - d0) * k;
}

/** About `count` round tick values covering [lo, hi]. */
export function niceTicks(lo: number, hi: number, count = 5): number[] {
  if (!(hi > lo)) return [lo];
  const raw = (hi - lo) / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const f = raw / mag;
  const step = (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * mag;
  const out: number[] = [];
  for (let v = Math.ceil(lo / step - 1e-9) * step; v <= hi + step * 1e-9; v += step) out.push(Math.round(v / step) * step);
  return out;
}
