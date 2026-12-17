/**
 * Pure helpers for two groups of widgets:
 * - signal sampling (AliasingDemo, ZPlaneExplorer): aliasing and z-plane frequency response;
 * - statistical sampling (CltSimulator, LawOfLargeNumbers, CiCoverage, PowerExplorer): a seeded PRNG,
 *   populations, sample means, normal and t distributions, confidence intervals and power.
 */

/**
 * The apparent (alias) frequency of a sinusoid of frequency f sampled at rate fs.
 * Returns the signed offset f - k fs closest to 0 (k = nearest integer to f/fs), its absolute value
 * (the frequency in [0, fs/2] that reconstruction produces) and the image index k.
 */
export function aliasOf(f: number, fs: number): { signed: number; apparent: number; k: number; aliased: boolean } {
  const k = Math.round(f / fs);
  const signed = f - k * fs;
  const apparent = Math.abs(signed);
  return { signed, apparent, k, aliased: Math.abs(apparent - Math.abs(f)) > 1e-9 };
}

/** Samples x[n] = cos(2π f n/fs + phi) for t in [0, tEnd]. */
export function sampleCos(f: number, fs: number, phi: number, tEnd: number): { t: number; v: number }[] {
  const out: { t: number; v: number }[] = [];
  const N = Math.floor(tEnd * fs + 1e-9);
  for (let n = 0; n <= N; n++) {
    const t = n / fs;
    out.push({ t, v: Math.cos(2 * Math.PI * f * t + phi) });
  }
  return out;
}

/**
 * The bandlimited reconstruction of the samples of cos(2π f t + phi) at rate fs, in closed form:
 * the ideal low-pass (cutoff fs/2) keeps only the image of frequency closest to 0, cos(2π fa t ± phi).
 * At exactly fa = fs/2 the samples are cos(πn + phi) and only the cos(phi) part survives.
 */
export function reconstructed(f: number, fs: number, phi: number): (t: number) => number {
  const { signed } = aliasOf(f, fs);
  if (Math.abs(Math.abs(signed) - fs / 2) < 1e-12) {
    return (t) => Math.cos(phi) * Math.cos(Math.PI * fs * t);
  }
  return (t) => Math.cos(2 * Math.PI * signed * t + phi);
}

/** Whittaker–Shannon interpolation from a finite list of samples (for checking reconstructed()). */
export function sincInterp(samples: number[], fs: number, t: number): number {
  let s = 0;
  for (let n = 0; n < samples.length; n++) {
    const u = fs * t - n;
    s += (samples[n] ?? 0) * (Math.abs(u) < 1e-12 ? 1 : Math.sin(Math.PI * u) / (Math.PI * u));
  }
  return s;
}

export type C = { re: number; im: number };
export const polar = (r: number, th: number): C => ({ re: r * Math.cos(th), im: r * Math.sin(th) });
const absDiff = (a: C, b: C) => Math.hypot(a.re - b.re, a.im - b.im);

/** |H(e^{jω})| for H(z) = K Π(z - z_i)/Π(z - p_i). */
export function zMagnitude(zeros: C[], poles: C[], w: number, K = 1): number {
  const u = { re: Math.cos(w), im: Math.sin(w) };
  let num = Math.abs(K);
  for (const z of zeros) num *= absDiff(u, z);
  let den = 1;
  for (const p of poles) den *= absDiff(u, p);
  return num / den;
}

/** Monic quadratic coefficients [1, c1, c2] of (z - r)(z - r̄) for a conjugate pair. */
export function pairCoeffs(r: C): [number, number, number] {
  return [1, -2 * r.re, r.re * r.re + r.im * r.im];
}

/**
 * Impulse response of H(z) = (1 + b1 z^-1 + b2 z^-2)/(1 + a1 z^-1 + a2 z^-2) for n = 0..N-1,
 * from y[n] = x[n] + b1 x[n-1] + b2 x[n-2] - a1 y[n-1] - a2 y[n-2].
 */
export function biquadImpulse(b: [number, number, number], a: [number, number, number], N: number): number[] {
  const y: number[] = [];
  for (let n = 0; n < N; n++) {
    const x = (k: number) => (k === 0 ? 1 : 0);
    let v = b[0] * x(n) + b[1] * x(n - 1) + b[2] * x(n - 2);
    if (n >= 1) v -= a[1] * (y[n - 1] ?? 0);
    if (n >= 2) v -= a[2] * (y[n - 2] ?? 0);
    y.push(v / a[0]);
  }
  return y;
}

/** Largest pole radius decides stability of a causal system. */
export function zStability(poles: C[]): "stable" | "marginal" | "unstable" {
  const r = Math.max(...poles.map((p) => Math.hypot(p.re, p.im)));
  if (r < 1 - 1e-9) return "stable";
  if (r <= 1 + 1e-9) return "marginal";
  return "unstable";
}

// ---------------------------------------------------------------------------
// Statistical sampling (probability & statistics widgets)
// ---------------------------------------------------------------------------

/** A uniform [0, 1) random number generator. */
export type Rng = () => number;

/** mulberry32: a tiny, fast, seeded 32-bit PRNG (deterministic for tests). */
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

/** A standard normal variate by Box–Muller. */
export function randNormal(rng: Rng): number {
  const u = 1 - rng(); // (0, 1]
  const v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

export type PopulationKind = "uniform" | "exponential" | "bimodal" | "bernoulli";

export interface Population {
  kind: PopulationKind;
  label: string;
  /** What one observation measures, with its unit (empty for a 0/1 indicator). */
  quantity: string;
  unit: string;
  mu: number;
  sigma: number;
  /** Plotting domain for observations and sample means. */
  lo: number;
  hi: number;
  discrete: boolean;
  /** Density (continuous) or probability mass at x (discrete, x in {0, 1}). */
  pdf: (x: number) => number;
  draw: (rng: Rng) => number;
}

export function normalPdf(x: number, mu = 0, sigma = 1): number {
  const z = (x - mu) / sigma;
  return Math.exp(-0.5 * z * z) / (sigma * Math.sqrt(2 * Math.PI));
}

const BIMODAL = { m1: 2, m2: 7, s: 0.8, w: 0.5 };
const BERN_P = 0.3;

export function population(kind: PopulationKind): Population {
  switch (kind) {
    case "uniform":
      return {
        kind, label: "Uniform(0, 10)", quantity: "arrival offset", unit: "s",
        mu: 5, sigma: 10 / Math.sqrt(12), lo: 0, hi: 10, discrete: false,
        pdf: (x) => (x >= 0 && x <= 10 ? 0.1 : 0),
        draw: (rng) => 10 * rng(),
      };
    case "exponential":
      return {
        kind, label: "Exponential (mean 2)", quantity: "waiting time", unit: "min",
        mu: 2, sigma: 2, lo: 0, hi: 10, discrete: false,
        pdf: (x) => (x >= 0 ? 0.5 * Math.exp(-x / 2) : 0),
        draw: (rng) => -2 * Math.log(1 - rng()),
      };
    case "bimodal": {
      const { m1, m2, s, w } = BIMODAL;
      const mu = w * m1 + (1 - w) * m2;
      const second = w * (s * s + m1 * m1) + (1 - w) * (s * s + m2 * m2);
      return {
        kind, label: "Bimodal mixture", quantity: "part length deviation", unit: "mm",
        mu, sigma: Math.sqrt(second - mu * mu), lo: 0, hi: 9, discrete: false,
        pdf: (x) => w * normalPdf(x, m1, s) + (1 - w) * normalPdf(x, m2, s),
        draw: (rng) => (rng() < w ? m1 : m2) + s * randNormal(rng),
      };
    }
    case "bernoulli":
      return {
        kind, label: `Bernoulli(${BERN_P})`, quantity: "defective indicator", unit: "",
        mu: BERN_P, sigma: Math.sqrt(BERN_P * (1 - BERN_P)), lo: 0, hi: 1, discrete: true,
        pdf: (x) => (x === 1 ? BERN_P : x === 0 ? 1 - BERN_P : 0),
        draw: (rng) => (rng() < BERN_P ? 1 : 0),
      };
  }
}

/** `count` sample means, each of n independent draws from the population. */
export function sampleMeans(pop: Population, n: number, count: number, rng: Rng): number[] {
  const out: number[] = [];
  for (let k = 0; k < count; k++) {
    let s = 0;
    for (let i = 0; i < n; i++) s += pop.draw(rng);
    out.push(s / n);
  }
  return out;
}

/** Sample mean and sample standard deviation (divisor m - 1; sd 0 for a single value). */
export function meanSd(xs: readonly number[]): { mean: number; sd: number } {
  const m = xs.length;
  if (m === 0) return { mean: NaN, sd: NaN };
  let s = 0;
  for (const x of xs) s += x;
  const mean = s / m;
  if (m === 1) return { mean, sd: 0 };
  let q = 0;
  for (const x of xs) q += (x - mean) * (x - mean);
  return { mean, sd: Math.sqrt(q / (m - 1)) };
}

/** Equal-width histogram on [lo, hi] with densities (count / (total · width)); values outside are clamped into the end bins. */
export function histogram(xs: readonly number[], lo: number, hi: number, bins: number): { x0: number; x1: number; count: number; density: number }[] {
  const w = (hi - lo) / bins;
  const counts = new Array<number>(bins).fill(0);
  for (const x of xs) {
    const k = Math.min(bins - 1, Math.max(0, Math.floor((x - lo) / w)));
    counts[k] = (counts[k] ?? 0) + 1;
  }
  const total = xs.length || 1;
  return counts.map((c, k) => ({ x0: lo + k * w, x1: lo + (k + 1) * w, count: c, density: c / (total * w) }));
}

/** Standard normal CDF via the complementary error function (Numerical Recipes erfcc, |rel. error| < 1.2e-7). */
export function normalCdf(x: number, mu = 0, sigma = 1): number {
  const z = -(x - mu) / (sigma * Math.SQRT2); // Φ(x) = erfc(-x/√2)/2
  const t = 1 / (1 + 0.5 * Math.abs(z));
  const r =
    t *
    Math.exp(
      -z * z - 1.26551223 +
        t * (1.00002368 + t * (0.37409196 + t * (0.09678418 + t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))),
    );
  const erfc = z >= 0 ? r : 2 - r;
  return 0.5 * erfc;
}

/** Standard normal quantile (Acklam's rational approximation plus one Halley refinement step). */
export function normalInv(p: number): number {
  if (p <= 0) return -Infinity;
  if (p >= 1) return Infinity;
  const a = [-3.969683028665376e1, 2.209460984245205e2, -2.759285104469687e2, 1.38357751867269e2, -3.066479806614716e1, 2.506628277459239];
  const b = [-5.447609879822406e1, 1.615858368580409e2, -1.556989798598866e2, 6.680131188771972e1, -1.328068155288572e1];
  const c = [-7.784894002430293e-3, -3.223964580411365e-1, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [7.784695709041462e-3, 3.224671290700398e-1, 2.445134137142996, 3.754408661907416];
  const A = (i: number) => a[i] ?? 0, B = (i: number) => b[i] ?? 0, Cc = (i: number) => c[i] ?? 0, D = (i: number) => d[i] ?? 0;
  const pl = 0.02425;
  let x: number;
  if (p < pl) {
    const q = Math.sqrt(-2 * Math.log(p));
    x = (((((Cc(0) * q + Cc(1)) * q + Cc(2)) * q + Cc(3)) * q + Cc(4)) * q + Cc(5)) / ((((D(0) * q + D(1)) * q + D(2)) * q + D(3)) * q + 1);
  } else if (p <= 1 - pl) {
    const q = p - 0.5;
    const r = q * q;
    x = ((((((A(0) * r + A(1)) * r + A(2)) * r + A(3)) * r + A(4)) * r + A(5)) * q) / (((((B(0) * r + B(1)) * r + B(2)) * r + B(3)) * r + B(4)) * r + 1);
  } else {
    const q = Math.sqrt(-2 * Math.log(1 - p));
    x = -(((((Cc(0) * q + Cc(1)) * q + Cc(2)) * q + Cc(3)) * q + Cc(4)) * q + Cc(5)) / ((((D(0) * q + D(1)) * q + D(2)) * q + D(3)) * q + 1);
  }
  const e = normalCdf(x) - p;
  const u = e * Math.sqrt(2 * Math.PI) * Math.exp((x * x) / 2);
  return x - u / (1 + (x * u) / 2);
}

/** ln Γ(x) for x > 0 (Lanczos, g = 7). */
export function lnGamma(x: number): number {
  const g = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  if (x < 0.5) return Math.log(Math.PI / Math.abs(Math.sin(Math.PI * x))) - lnGamma(1 - x);
  const xx = x - 1;
  let s = g[0] ?? 0;
  for (let i = 1; i < 9; i++) s += (g[i] ?? 0) / (xx + i);
  const t = xx + 7.5;
  return 0.5 * Math.log(2 * Math.PI) + (xx + 0.5) * Math.log(t) - t + Math.log(s);
}

/** Continued fraction for the incomplete beta function (modified Lentz, Numerical Recipes betacf). */
function betaCf(a: number, b: number, x: number): number {
  const FPMIN = 1e-300, EPS = 3e-15;
  const qab = a + b, qap = a + 1, qam = a - 1;
  let c = 1;
  let d = 1 - (qab * x) / qap;
  if (Math.abs(d) < FPMIN) d = FPMIN;
  d = 1 / d;
  let h = d;
  for (let m = 1; m <= 300; m++) {
    const m2 = 2 * m;
    let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    c = 1 + aa / c;
    if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d;
    h *= d * c;
    aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    c = 1 + aa / c;
    if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < EPS) break;
  }
  return h;
}

/** Regularized incomplete beta function I_x(a, b). */
export function regIncBeta(x: number, a: number, b: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const bt = Math.exp(lnGamma(a + b) - lnGamma(a) - lnGamma(b) + a * Math.log(x) + b * Math.log(1 - x));
  if (x < (a + 1) / (a + b + 2)) return (bt * betaCf(a, b, x)) / a;
  return 1 - (bt * betaCf(b, a, 1 - x)) / b;
}

/** CDF of Student's t with df degrees of freedom: P(T ≤ t) = 1 - I_{df/(df+t²)}(df/2, 1/2)/2 for t ≥ 0. */
export function tCdf(t: number, df: number): number {
  const ib = regIncBeta(df / (df + t * t), df / 2, 0.5);
  return t >= 0 ? 1 - ib / 2 : ib / 2;
}

/** Quantile of Student's t (tinv(p, df)), by bracketing and bisection on tCdf. */
export function tInv(p: number, df: number): number {
  if (p <= 0) return -Infinity;
  if (p >= 1) return Infinity;
  let lo = -1, hi = 1;
  while (tCdf(lo, df) > p) lo *= 2;
  while (tCdf(hi, df) < p) hi *= 2;
  for (let i = 0; i < 200 && hi - lo > 1e-12; i++) {
    const mid = 0.5 * (lo + hi);
    if (tCdf(mid, df) < p) lo = mid;
    else hi = mid;
  }
  return 0.5 * (lo + hi);
}

export type CiKind = "z" | "t";

/** Two-sided critical value for confidence level conf (e.g. 0.95): z_{α/2} or t_{α/2, n-1}. */
export function ciCritical(kind: CiKind, conf: number, n: number): number {
  const p = 1 - (1 - conf) / 2;
  return kind === "z" ? normalInv(p) : tInv(p, n - 1);
}

export interface Interval {
  mean: number;
  lo: number;
  hi: number;
  covers: boolean;
}

/**
 * Confidence interval for μ from one sample: x̄ ± z σ/√n (σ known, kind "z") or x̄ ± t s/√n (kind "t").
 */
export function confidenceInterval(xs: readonly number[], conf: number, kind: CiKind, mu: number, sigma: number): Interval {
  const n = xs.length;
  const { mean, sd } = meanSd(xs);
  const half = ciCritical(kind, conf, n) * (kind === "z" ? sigma : sd) / Math.sqrt(n);
  return { mean, lo: mean - half, hi: mean + half, covers: mean - half <= mu && mu <= mean + half };
}

/** `count` raw normal samples of size maxN (reuse the first n of each so slider changes keep the same data). */
export function normalSamples(count: number, maxN: number, mu: number, sigma: number, rng: Rng): number[][] {
  const out: number[][] = [];
  for (let k = 0; k < count; k++) {
    const row: number[] = [];
    for (let i = 0; i < maxN; i++) row.push(mu + sigma * randNormal(rng));
    out.push(row);
  }
  return out;
}

/** Intervals for the first n observations of each raw sample. */
export function intervalsFor(samples: readonly number[][], n: number, conf: number, kind: CiKind, mu: number, sigma: number): Interval[] {
  return samples.map((row) => confidenceInterval(row.slice(0, n), conf, kind, mu, sigma));
}

// --- law of large numbers -----------------------------------------------------

export type Experiment = "coin" | "die";

export function experimentInfo(e: Experiment): { mu: number; sigma: number; lo: number; hi: number; label: string; quantity: string } {
  return e === "coin"
    ? { mu: 0.5, sigma: 0.5, lo: 0, hi: 1, label: "fair coin", quantity: "proportion of heads" }
    : { mu: 3.5, sigma: Math.sqrt(35 / 12), lo: 1, hi: 6, label: "fair die", quantity: "mean face value" };
}

export function trial(e: Experiment, rng: Rng): number {
  return e === "coin" ? (rng() < 0.5 ? 1 : 0) : 1 + Math.floor(6 * rng());
}

export interface RunState {
  n: number;
  sum: number;
  /** (number of trials, running estimate) recorded at roughly log-spaced trial counts. */
  path: { n: number; est: number }[];
}

export const emptyRun = (): RunState => ({ n: 0, sum: 0, path: [] });

/** Adds `more` trials to a run, recording the running mean at every trial up to 100 and then every ~1%. */
export function extendRun(state: RunState, more: number, e: Experiment, rng: Rng): RunState {
  let { n, sum } = state;
  const path = state.path.slice();
  const last = path[path.length - 1];
  let next = last ? Math.max(last.n + 1, Math.ceil(last.n * 1.01)) : 1;
  const end = n + more;
  while (n < end) {
    sum += trial(e, rng);
    n += 1;
    if (n >= next || n === end) {
      path.push({ n, est: sum / n });
      next = n < 100 ? n + 1 : Math.ceil(n * 1.01);
    }
  }
  return { n, sum, path };
}

/** Chebyshev: P(|X̄_N - μ| ≥ k σ/√N) ≤ 1/k²; the half-width for a band holding with probability ≥ level. */
export function chebyshevHalfWidth(sigma: number, N: number, level: number): number {
  const k = 1 / Math.sqrt(1 - level);
  return (k * sigma) / Math.sqrt(N);
}

// --- power of a z test -----------------------------------------------------------

export interface PowerInput {
  alpha: number;
  /** True mean minus hypothesized mean (μ₁ - μ₀). */
  delta: number;
  sigma: number;
  n: number;
  sided: "one" | "two";
}

export interface PowerResult {
  se: number;
  /** Standardized effect δ/(σ/√n). */
  d: number;
  /** z critical value (z_α one-sided upper, z_{α/2} two-sided). */
  zCrit: number;
  beta: number;
  power: number;
}

/**
 * Power of the z test of H₀: μ = μ₀ with known σ.
 * One-sided (H₁: μ > μ₀): power = 1 - Φ(z_α - d).
 * Two-sided: power = 1 - Φ(z_{α/2} - d) + Φ(-z_{α/2} - d).  Here d = δ√n/σ.
 */
export function zTestPower({ alpha, delta, sigma, n, sided }: PowerInput): PowerResult {
  const se = sigma / Math.sqrt(n);
  const d = delta / se;
  if (sided === "one") {
    const zCrit = normalInv(1 - alpha);
    const beta = normalCdf(zCrit - d);
    return { se, d, zCrit, beta, power: 1 - beta };
  }
  const zCrit = normalInv(1 - alpha / 2);
  const beta = normalCdf(zCrit - d) - normalCdf(-zCrit - d);
  return { se, d, zCrit, beta, power: 1 - beta };
}

// --- plotting helper ---------------------------------------------------------------

/** "Nice" tick values (steps of 1, 2 or 5 × 10^k) covering [lo, hi] with about `target` ticks. */
export function niceTicks(lo: number, hi: number, target = 5): number[] {
  if (!(hi > lo)) return [lo];
  const raw = (hi - lo) / target;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = ([1, 2, 5, 10].find((m) => m * mag >= raw) ?? 10) * mag;
  const out: number[] = [];
  for (let v = Math.ceil(lo / step - 1e-9) * step; v <= hi + 1e-9 * step; v += step) out.push(Math.abs(v) < 1e-12 * step ? 0 : v);
  return out;
}
