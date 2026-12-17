/**
 * Pure probability numerics for the BayesExplorer, DiscreteDistribution,
 * ContinuousDistribution and JointScatter widgets (no React, unit-tested).
 */

// ---------------------------------------------------------------------------
// Seeded randomness
// ---------------------------------------------------------------------------

/** mulberry32: a tiny, fast 32-bit seeded PRNG returning uniforms in [0, 1). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A pair of independent standard normals from two uniforms (Box-Muller). */
export function boxMuller(rng: () => number): [number, number] {
  const u1 = 1 - rng(); // in (0, 1]
  const u2 = rng();
  const r = Math.sqrt(-2 * Math.log(u1));
  return [r * Math.cos(2 * Math.PI * u2), r * Math.sin(2 * Math.PI * u2)];
}

// ---------------------------------------------------------------------------
// Bayes' rule for a diagnostic test
// ---------------------------------------------------------------------------

export interface BayesResult {
  /** Natural frequencies out of `total` cases (not rounded). */
  tp: number;
  fn: number;
  fp: number;
  tn: number;
  /** P(D | +) */
  postPos: number;
  /** P(D | -) */
  postNeg: number;
  /** P(+) */
  pPos: number;
}

/**
 * prevalence = P(D), sensitivity = P(+ | D), specificity = P(- | not D).
 * Returns the natural-frequency tree for `total` cases and both posteriors.
 */
export function bayes(prevalence: number, sensitivity: number, specificity: number, total = 1000): BayesResult {
  const d = prevalence * total;
  const h = total - d;
  const tp = d * sensitivity;
  const fn = d - tp;
  const tn = h * specificity;
  const fp = h - tn;
  const pos = tp + fp;
  const neg = fn + tn;
  return {
    tp,
    fn,
    fp,
    tn,
    postPos: pos > 0 ? tp / pos : 0,
    postNeg: neg > 0 ? fn / neg : 0,
    pPos: pos / total,
  };
}

/**
 * Rounds the four natural frequencies to whole cases that still add up to `total`
 * (largest-remainder method), for an icon array.
 */
export function roundCounts(r: BayesResult, total = 1000): { tp: number; fn: number; fp: number; tn: number } {
  const raw = [r.tp, r.fn, r.fp, r.tn];
  const floors = raw.map((v) => Math.floor(v + 1e-9));
  let left = total - floors.reduce((s, v) => s + v, 0);
  const order = raw.map((v, i) => ({ i, rem: v - Math.floor(v + 1e-9) })).sort((p, q) => q.rem - p.rem);
  for (const o of order) {
    if (left <= 0) break;
    floors[o.i] = (floors[o.i] ?? 0) + 1;
    left--;
  }
  return { tp: floors[0] ?? 0, fn: floors[1] ?? 0, fp: floors[2] ?? 0, tn: floors[3] ?? 0 };
}

// ---------------------------------------------------------------------------
// Special functions
// ---------------------------------------------------------------------------

const LANCZOS = [
  676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905,
  -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7,
];

/** ln Γ(x) for x > 0 (Lanczos, g = 7; relative error ~1e-15). */
export function lnGamma(x: number): number {
  if (x < 0.5) return Math.log(Math.PI / Math.abs(Math.sin(Math.PI * x))) - lnGamma(1 - x);
  const z = x - 1;
  let s = 0.99999999999980993;
  for (let i = 0; i < LANCZOS.length; i++) s += (LANCZOS[i] ?? 0) / (z + i + 1);
  const t = z + LANCZOS.length - 0.5;
  return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(s);
}

export function gammaFn(x: number): number {
  return Math.exp(lnGamma(x));
}

/** ln C(n, k). */
export function lnChoose(n: number, k: number): number {
  if (k < 0 || k > n) return -Infinity;
  return lnGamma(n + 1) - lnGamma(k + 1) - lnGamma(n - k + 1);
}

/**
 * erf(x): Maclaurin series for |x| <= 3, continued fraction for erfc beyond.
 * Absolute error below 1e-13 everywhere (well inside the 1e-7 requirement).
 */
export function erf(x: number): number {
  if (x < 0) return -erf(-x);
  if (x <= 3) {
    // erf x = 2/sqrt(pi) * sum (-1)^n x^(2n+1) / (n! (2n+1))
    let term = x;
    let sum = x;
    const x2 = x * x;
    for (let n = 1; n < 200; n++) {
      term *= -x2 / n;
      const add = term / (2 * n + 1);
      sum += add;
      if (Math.abs(add) < 1e-17 * Math.abs(sum)) break;
    }
    return (2 / Math.sqrt(Math.PI)) * sum;
  }
  return 1 - erfcCF(x);
}

/** erfc(x) for x >= 3 via the continued fraction, evaluated bottom-up. */
function erfcCF(x: number): number {
  // erfc x = e^{-x^2}/sqrt(pi) * 1/(x + (1/2)/(x + 1/(x + (3/2)/(x + 2/(x + ...)))))
  let f = x;
  for (let k = 80; k >= 1; k--) f = x + k / 2 / f;
  return Math.exp(-x * x) / Math.sqrt(Math.PI) / f;
}

export function normalPdf(x: number, mu = 0, sigma = 1): number {
  const z = (x - mu) / sigma;
  return Math.exp(-0.5 * z * z) / (sigma * Math.sqrt(2 * Math.PI));
}

export function normalCdf(x: number, mu = 0, sigma = 1): number {
  const z = (x - mu) / (sigma * Math.SQRT2);
  if (z < -3) return 0.5 * erfcCF(-z);
  return 0.5 * (1 + erf(z));
}

/**
 * Regularized lower incomplete gamma P(a, x) = γ(a, x)/Γ(a):
 * power series for x < a + 1, Lentz continued fraction for Q otherwise.
 */
export function gammaP(a: number, x: number): number {
  if (x <= 0) return 0;
  const lnPre = a * Math.log(x) - x - lnGamma(a);
  if (x < a + 1) {
    let ap = a;
    let del = 1 / a;
    let sum = del;
    for (let n = 0; n < 1000; n++) {
      ap += 1;
      del *= x / ap;
      sum += del;
      if (Math.abs(del) < Math.abs(sum) * 1e-15) break;
    }
    return sum * Math.exp(lnPre);
  }
  const tiny = 1e-300;
  let b = x + 1 - a;
  let c = 1 / tiny;
  let d = 1 / b;
  let h = d;
  for (let i = 1; i < 1000; i++) {
    const an = -i * (i - a);
    b += 2;
    d = an * d + b;
    if (Math.abs(d) < tiny) d = tiny;
    c = b + an / c;
    if (Math.abs(c) < tiny) c = tiny;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < 1e-15) break;
  }
  return 1 - Math.exp(lnPre) * h;
}

/** Composite Simpson's rule on [a, b] with n (even) panels. */
export function simpson(f: (x: number) => number, a: number, b: number, n = 1000): number {
  const m = n % 2 === 0 ? n : n + 1;
  const h = (b - a) / m;
  let s = f(a) + f(b);
  for (let i = 1; i < m; i++) s += (i % 2 === 1 ? 4 : 2) * f(a + i * h);
  return (s * h) / 3;
}

// ---------------------------------------------------------------------------
// Discrete distributions
// ---------------------------------------------------------------------------

export type DiscreteFamily = "binomial" | "geometric" | "poisson" | "hypergeometric";

export interface DiscreteParams {
  /** binomial trials / hypergeometric draws */
  n: number;
  /** success probability (binomial, geometric) */
  p: number;
  /** Poisson rate */
  lambda: number;
  /** hypergeometric population size */
  N: number;
  /** hypergeometric successes in the population */
  K: number;
}

export interface DiscreteDist {
  label: string;
  /** Smallest and largest k shown (the true support, truncated where the tail is < 1e-4). */
  kMin: number;
  kMax: number;
  pmf: (k: number) => number;
  mean: number;
  variance: number;
  pmfTex: string;
  meanTex: string;
  varTex: string;
}

export function binomialPmf(k: number, n: number, p: number): number {
  if (!Number.isInteger(k) || k < 0 || k > n) return 0;
  if (p <= 0) return k === 0 ? 1 : 0;
  if (p >= 1) return k === n ? 1 : 0;
  return Math.exp(lnChoose(n, k) + k * Math.log(p) + (n - k) * Math.log(1 - p));
}

/** Geometric: number of trials up to and including the first success, k = 1, 2, ... */
export function geometricPmf(k: number, p: number): number {
  if (!Number.isInteger(k) || k < 1) return 0;
  return Math.pow(1 - p, k - 1) * p;
}

export function poissonPmf(k: number, lambda: number): number {
  if (!Number.isInteger(k) || k < 0) return 0;
  return Math.exp(k * Math.log(lambda) - lambda - lnGamma(k + 1));
}

/** Hypergeometric: k successes in n draws without replacement from N items of which K are successes. */
export function hypergeometricPmf(k: number, N: number, K: number, n: number): number {
  if (!Number.isInteger(k) || k < Math.max(0, n - (N - K)) || k > Math.min(n, K)) return 0;
  return Math.exp(lnChoose(K, k) + lnChoose(N - K, n - k) - lnChoose(N, n));
}

function tailEnd(pmf: (k: number) => number, start: number, cap: number): number {
  let c = 0;
  let k = start;
  for (; k < cap; k++) {
    c += pmf(k);
    if (c > 1 - 1e-4) break;
  }
  return k;
}

function f2(x: number): string {
  return Number.isInteger(x) ? String(x) : x.toFixed(2);
}

export function discreteDist(family: DiscreteFamily, prm: DiscreteParams): DiscreteDist {
  switch (family) {
    case "binomial": {
      const { n, p } = prm;
      return {
        label: "Binomial",
        kMin: 0,
        kMax: n,
        pmf: (k) => binomialPmf(k, n, p),
        mean: n * p,
        variance: n * p * (1 - p),
        pmfTex: `\\binom{${n}}{k}(${f2(p)})^k(${f2(1 - p)})^{${n}-k}`,
        meanTex: "np",
        varTex: "np(1-p)",
      };
    }
    case "geometric": {
      const { p } = prm;
      const pmf = (k: number) => geometricPmf(k, p);
      return {
        label: "Geometric",
        kMin: 1,
        kMax: Math.max(2, tailEnd(pmf, 1, 200)),
        pmf,
        mean: 1 / p,
        variance: (1 - p) / (p * p),
        pmfTex: `(${f2(1 - p)})^{k-1}(${f2(p)})`,
        meanTex: "\\tfrac{1}{p}",
        varTex: "\\tfrac{1-p}{p^2}",
      };
    }
    case "poisson": {
      const { lambda } = prm;
      const pmf = (k: number) => poissonPmf(k, lambda);
      return {
        label: "Poisson",
        kMin: 0,
        kMax: Math.max(3, tailEnd(pmf, 0, 200)),
        pmf,
        mean: lambda,
        variance: lambda,
        pmfTex: `\\frac{e^{-${f2(lambda)}}(${f2(lambda)})^k}{k!}`,
        meanTex: "\\lambda",
        varTex: "\\lambda",
      };
    }
    case "hypergeometric": {
      const { N } = prm;
      const K = Math.min(prm.K, N);
      const n = Math.min(prm.n, N);
      const q = K / N;
      return {
        label: "Hypergeometric",
        kMin: Math.max(0, n - (N - K)),
        kMax: Math.min(n, K),
        pmf: (k) => hypergeometricPmf(k, N, K, n),
        mean: n * q,
        variance: N > 1 ? n * q * (1 - q) * ((N - n) / (N - 1)) : 0,
        pmfTex: `\\frac{\\binom{${K}}{k}\\binom{${N - K}}{${n}-k}}{\\binom{${N}}{${n}}}`,
        meanTex: "n\\tfrac{K}{N}",
        varTex: "n\\tfrac{K}{N}\\left(1-\\tfrac{K}{N}\\right)\\tfrac{N-n}{N-1}",
      };
    }
  }
}

/** P(a <= X <= b) for integer a <= b. */
export function discreteRange(D: DiscreteDist, a: number, b: number): number {
  let s = 0;
  for (let k = Math.ceil(Math.min(a, b)); k <= Math.floor(Math.max(a, b)); k++) s += D.pmf(k);
  return Math.min(1, s);
}

export function discreteCdf(D: DiscreteDist, k: number): number {
  return discreteRange(D, Math.min(D.kMin, 0), k);
}

/** Mean and variance computed directly from the PMF over [kMin, kMax + extra]. */
export function momentsFromPmf(pmf: (k: number) => number, kMin: number, kMax: number): { mean: number; variance: number; total: number } {
  let s0 = 0;
  let s1 = 0;
  let s2 = 0;
  for (let k = kMin; k <= kMax; k++) {
    const p = pmf(k);
    s0 += p;
    s1 += k * p;
    s2 += k * k * p;
  }
  return { total: s0, mean: s1, variance: s2 - s1 * s1 };
}

// ---------------------------------------------------------------------------
// Continuous distributions
// ---------------------------------------------------------------------------

export type ContinuousFamily = "normal" | "exponential" | "uniform" | "gamma" | "weibull";

export interface ContinuousParams {
  mu: number;
  sigma: number;
  /** exponential rate */
  rate: number;
  /** uniform endpoints */
  lo: number;
  hi: number;
  /** gamma shape k and scale theta */
  shape: number;
  scale: number;
  /** Weibull shape k and scale lambda */
  wShape: number;
  wScale: number;
}

export interface ContinuousDist {
  label: string;
  pdf: (x: number) => number;
  cdf: (x: number) => number;
  mean: number;
  sd: number;
  /** Plot window. */
  xMin: number;
  xMax: number;
  pdfTex: string;
  meanTex: string;
  sdTex: string;
}

export function exponentialCdf(x: number, rate: number): number {
  return x <= 0 ? 0 : 1 - Math.exp(-rate * x);
}

export function gammaPdf(x: number, k: number, theta: number): number {
  if (x < 0) return 0;
  if (x === 0) return k === 1 ? 1 / theta : k < 1 ? Infinity : 0;
  return Math.exp((k - 1) * Math.log(x) - x / theta - lnGamma(k) - k * Math.log(theta));
}

export function gammaCdf(x: number, k: number, theta: number): number {
  return x <= 0 ? 0 : gammaP(k, x / theta);
}

export function weibullPdf(x: number, k: number, lambda: number): number {
  if (x < 0) return 0;
  if (x === 0) return k === 1 ? 1 / lambda : k < 1 ? Infinity : 0;
  const t = x / lambda;
  return (k / lambda) * Math.pow(t, k - 1) * Math.exp(-Math.pow(t, k));
}

export function weibullCdf(x: number, k: number, lambda: number): number {
  return x <= 0 ? 0 : 1 - Math.exp(-Math.pow(x / lambda, k));
}

export function continuousDist(family: ContinuousFamily, prm: ContinuousParams): ContinuousDist {
  switch (family) {
    case "normal": {
      const { mu, sigma } = prm;
      return {
        label: "Normal",
        pdf: (x) => normalPdf(x, mu, sigma),
        cdf: (x) => normalCdf(x, mu, sigma),
        mean: mu,
        sd: sigma,
        xMin: mu - 4 * sigma,
        xMax: mu + 4 * sigma,
        pdfTex: `\\frac{1}{${f2(sigma)}\\sqrt{2\\pi}}e^{-(x-${f2(mu)})^2/(2\\cdot ${f2(sigma)}^2)}`,
        meanTex: "\\mu",
        sdTex: "\\sigma",
      };
    }
    case "exponential": {
      const { rate } = prm;
      return {
        label: "Exponential",
        pdf: (x) => (x < 0 ? 0 : rate * Math.exp(-rate * x)),
        cdf: (x) => exponentialCdf(x, rate),
        mean: 1 / rate,
        sd: 1 / rate,
        xMin: 0,
        xMax: 6 / rate,
        pdfTex: `${f2(rate)}\\,e^{-${f2(rate)}x}`,
        meanTex: "\\tfrac{1}{\\lambda}",
        sdTex: "\\tfrac{1}{\\lambda}",
      };
    }
    case "uniform": {
      const a = Math.min(prm.lo, prm.hi);
      const b = Math.max(prm.lo, prm.hi);
      const w = Math.max(b - a, 1e-9);
      return {
        label: "Uniform",
        pdf: (x) => (x >= a && x <= b ? 1 / w : 0),
        cdf: (x) => (x <= a ? 0 : x >= b ? 1 : (x - a) / w),
        mean: (a + b) / 2,
        sd: w / Math.sqrt(12),
        xMin: a - 0.25 * w,
        xMax: b + 0.25 * w,
        pdfTex: `\\tfrac{1}{${f2(b)}-${f2(a)}}\\ \\text{on } [${f2(a)}, ${f2(b)}]`,
        meanTex: "\\tfrac{a+b}{2}",
        sdTex: "\\tfrac{b-a}{\\sqrt{12}}",
      };
    }
    case "gamma": {
      const { shape: k, scale: th } = prm;
      const mean = k * th;
      const sd = Math.sqrt(k) * th;
      return {
        label: "Gamma",
        pdf: (x) => gammaPdf(x, k, th),
        cdf: (x) => gammaCdf(x, k, th),
        mean,
        sd,
        xMin: 0,
        xMax: mean + 5 * sd,
        pdfTex: `\\frac{x^{${f2(k)}-1}e^{-x/${f2(th)}}}{\\Gamma(${f2(k)})\\,${f2(th)}^{${f2(k)}}}`,
        meanTex: "k\\theta",
        sdTex: "\\sqrt{k}\\,\\theta",
      };
    }
    case "weibull": {
      const { wShape: k, wScale: l } = prm;
      const g1 = gammaFn(1 + 1 / k);
      const g2 = gammaFn(1 + 2 / k);
      const mean = l * g1;
      const sd = l * Math.sqrt(Math.max(0, g2 - g1 * g1));
      return {
        label: "Weibull",
        pdf: (x) => weibullPdf(x, k, l),
        cdf: (x) => weibullCdf(x, k, l),
        mean,
        sd,
        xMin: 0,
        xMax: l * Math.pow(-Math.log(5e-3), 1 / k),
        pdfTex: `\\tfrac{${f2(k)}}{${f2(l)}}\\left(\\tfrac{x}{${f2(l)}}\\right)^{${f2(k)}-1}e^{-(x/${f2(l)})^{${f2(k)}}}`,
        meanTex: "\\lambda\\,\\Gamma(1+1/k)",
        sdTex: "\\lambda\\sqrt{\\Gamma(1+2/k)-\\Gamma(1+1/k)^2}",
      };
    }
  }
}

/** P(a < X < b) from the CDF. */
export function continuousRange(D: ContinuousDist, a: number, b: number): number {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  return Math.max(0, D.cdf(hi) - D.cdf(lo));
}

// ---------------------------------------------------------------------------
// Bivariate normal samples and sample statistics
// ---------------------------------------------------------------------------

export interface Sample2D {
  x: number[];
  y: number[];
}

/**
 * n draws of (X, Y) with means 0, SDs sx, sy and correlation rho:
 * X = sx Z1, Y = sy (rho Z1 + sqrt(1 - rho^2) Z2).
 */
export function bivariateNormal(n: number, rho: number, sx: number, sy: number, seed: number): Sample2D {
  const rng = mulberry32(seed);
  const x: number[] = [];
  const y: number[] = [];
  const c = Math.sqrt(Math.max(0, 1 - rho * rho));
  for (let i = 0; i < n; i++) {
    const [z1, z2] = boxMuller(rng);
    x.push(sx * z1);
    y.push(sy * (rho * z1 + c * z2));
  }
  return { x, y };
}

export function mean(v: readonly number[]): number {
  if (v.length === 0) return 0;
  let s = 0;
  for (const t of v) s += t;
  return s / v.length;
}

/** Unbiased sample covariance (divides by n - 1). */
export function sampleCov(x: readonly number[], y: readonly number[]): number {
  const n = Math.min(x.length, y.length);
  if (n < 2) return 0;
  const mx = mean(x);
  const my = mean(y);
  let s = 0;
  for (let i = 0; i < n; i++) s += ((x[i] ?? 0) - mx) * ((y[i] ?? 0) - my);
  return s / (n - 1);
}

export function sampleVar(x: readonly number[]): number {
  return sampleCov(x, x);
}

export function sampleCorr(x: readonly number[], y: readonly number[]): number {
  const d = Math.sqrt(sampleVar(x) * sampleVar(y));
  return d > 0 ? sampleCov(x, y) / d : 0;
}

/** Var(X + Y) = sx^2 + sy^2 + 2 rho sx sy. */
export function varOfSum(rho: number, sx: number, sy: number): number {
  return sx * sx + sy * sy + 2 * rho * sx * sy;
}

/** Counts of `v` in `bins` equal bins over [lo, hi] (values outside are dropped). */
export function histogram(v: readonly number[], lo: number, hi: number, bins: number): number[] {
  const out = new Array<number>(bins).fill(0);
  const w = (hi - lo) / bins;
  for (const t of v) {
    if (t < lo || t > hi) continue;
    const i = Math.min(bins - 1, Math.floor((t - lo) / w));
    out[i] = (out[i] ?? 0) + 1;
  }
  return out;
}
