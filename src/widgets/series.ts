/** Pure numerics for the sequences-and-series widgets (PartialSums, TaylorExplorer). */

export type SeriesKind = "geometric" | "harmonic" | "pseries" | "altharmonic" | "telescoping" | "factorial";

export interface SeriesInfo {
  /** n-th term, n starting at `start`. */
  term: (n: number, p: number) => number;
  start: number;
  /** The exact sum, or null when the series diverges (for this parameter). */
  sum: (p: number) => number | null;
}

export const SERIES: Record<SeriesKind, SeriesInfo> = {
  // sum_{n>=0} r^n, p = r
  geometric: { term: (n, r) => r ** n, start: 0, sum: (r) => (Math.abs(r) < 1 ? 1 / (1 - r) : null) },
  harmonic: { term: (n) => 1 / n, start: 1, sum: () => null },
  // sum_{n>=1} 1/n^p
  pseries: { term: (n, p) => 1 / n ** p, start: 1, sum: (p) => (p > 1 ? zeta(p) : null) },
  altharmonic: { term: (n) => (-1) ** (n + 1) / n, start: 1, sum: () => Math.LN2 },
  // sum_{n>=1} 1/(n(n+1)) = 1
  telescoping: { term: (n) => 1 / (n * (n + 1)), start: 1, sum: () => 1 },
  factorial: { term: (n) => 1 / factorial(n), start: 0, sum: () => Math.E },
};

export function factorial(n: number): number {
  let f = 1;
  for (let k = 2; k <= n; k++) f *= k;
  return f;
}

/** Riemann zeta for p > 1: direct sum plus an Euler–Maclaurin tail (accurate to ~1e-10 for p >= 1.05). */
export function zeta(p: number): number {
  const N = 50;
  let s = 0;
  for (let n = 1; n < N; n++) s += n ** -p;
  // tail from N: N^{1-p}/(p-1) + N^{-p}/2 + p N^{-p-1}/12 - p(p+1)(p+2) N^{-p-3}/720
  s += N ** (1 - p) / (p - 1) + N ** -p / 2 + (p * N ** (-p - 1)) / 12 - (p * (p + 1) * (p + 2) * N ** (-p - 3)) / 720;
  return s;
}

/** The first `count` terms and partial sums. */
export function partialSums(kind: SeriesKind, count: number, p = 0.5): { n: number; a: number; s: number }[] {
  const info = SERIES[kind];
  const out: { n: number; a: number; s: number }[] = [];
  let s = 0;
  for (let i = 0; i < count; i++) {
    const n = info.start + i;
    const a = info.term(n, p);
    s += a;
    out.push({ n, a, s });
  }
  return out;
}

export type TaylorKind = "exp" | "sin" | "cos" | "ln1p" | "geometric" | "atan" | "sqrt1p";

export interface TaylorInfo {
  f: (x: number) => number;
  /** Maclaurin coefficient of x^k. */
  coeff: (k: number) => number;
  /** Radius of convergence (Infinity for entire functions). */
  radius: number;
  /** Domain where f itself is defined (for plotting). */
  domain: [number, number];
}

export const TAYLOR: Record<TaylorKind, TaylorInfo> = {
  exp: { f: Math.exp, coeff: (k) => 1 / factorial(k), radius: Infinity, domain: [-Infinity, Infinity] },
  sin: { f: Math.sin, coeff: (k) => (k % 2 === 1 ? (-1) ** ((k - 1) / 2) / factorial(k) : 0), radius: Infinity, domain: [-Infinity, Infinity] },
  cos: { f: Math.cos, coeff: (k) => (k % 2 === 0 ? (-1) ** (k / 2) / factorial(k) : 0), radius: Infinity, domain: [-Infinity, Infinity] },
  ln1p: { f: (x) => Math.log(1 + x), coeff: (k) => (k === 0 ? 0 : (-1) ** (k + 1) / k), radius: 1, domain: [-1, Infinity] },
  geometric: { f: (x) => 1 / (1 - x), coeff: () => 1, radius: 1, domain: [-Infinity, Infinity] },
  atan: { f: Math.atan, coeff: (k) => (k % 2 === 1 ? (-1) ** ((k - 1) / 2) / k : 0), radius: 1, domain: [-Infinity, Infinity] },
  // (1 + x)^{1/2}: binomial coefficients C(1/2, k)
  sqrt1p: { f: (x) => Math.sqrt(1 + x), coeff: (k) => binom(0.5, k), radius: 1, domain: [-1, Infinity] },
};

/** Generalized binomial coefficient C(a, k). */
export function binom(a: number, k: number): number {
  let c = 1;
  for (let i = 0; i < k; i++) c *= (a - i) / (i + 1);
  return c;
}

/** Evaluate the degree-n Maclaurin polynomial at x (Horner). */
export function taylorPoly(kind: TaylorKind, n: number, x: number): number {
  const c = TAYLOR[kind].coeff;
  let s = 0;
  for (let k = n; k >= 0; k--) s = s * x + c(k);
  return s;
}
