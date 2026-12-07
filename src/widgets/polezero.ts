/**
 * Pole-zero numerics for a second-order transfer function
 *   H(s) = K (s - z) / ((s - p1)(s - p2))   (with a zero)   or   H(s) = K / ((s - p1)(s - p2))   (no zero),
 * where p1, p2 are a real pair or a complex-conjugate pair. Everything is closed form (partial fractions with
 * complex residues), so the widget plots exact curves. Pure and unit-tested.
 */

export interface Cx {
  re: number;
  im: number;
}

export const cx = (re: number, im = 0): Cx => ({ re, im });
export const add = (a: Cx, b: Cx): Cx => cx(a.re + b.re, a.im + b.im);
export const sub = (a: Cx, b: Cx): Cx => cx(a.re - b.re, a.im - b.im);
export const mul = (a: Cx, b: Cx): Cx => cx(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re);
export const scale = (a: Cx, k: number): Cx => cx(a.re * k, a.im * k);
export function div(a: Cx, b: Cx): Cx {
  const d = b.re * b.re + b.im * b.im;
  return cx((a.re * b.re + a.im * b.im) / d, (a.im * b.re - a.re * b.im) / d);
}
export const cexp = (a: Cx): Cx => scale(cx(Math.cos(a.im), Math.sin(a.im)), Math.exp(a.re));
export const cabs = (a: Cx): number => Math.hypot(a.re, a.im);

export type PoleMode = "complex" | "real";

export interface SystemSpec {
  /** complex: poles sigma ± i omega. real: poles p1, p2 (on the real axis). */
  mode: PoleMode;
  sigma: number;
  omega: number;
  p1: number;
  p2: number;
  /** Real zero location, or null for no finite zero. */
  zero: number | null;
}

export interface Term {
  /** Coefficient c of c t^k e^{p t} (complex; terms of a conjugate pair appear together, so the sum is real). */
  c: Cx;
  k: 0 | 1;
  p: Cx;
}

export interface PzSystem {
  poles: [Cx, Cx];
  zero: number | null;
  /** Gain chosen so that H(0) = 1 when that is possible (no pole and no zero at s = 0); otherwise K = 1. */
  K: number;
  /** Denominator s^2 + a1 s + a0. */
  a1: number;
  a0: number;
  repeated: boolean;
  /** Impulse response h(t) = Σ c t^k e^{pt} for t ≥ 0. */
  impulse: Term[];
  H: (s: Cx) => Cx;
  h: (t: number) => number;
  /** Unit-step response: y(t) = ∫_0^t h. */
  step: (t: number) => number;
  stability: "stable" | "marginal" | "unstable";
  /** Natural frequency and damping ratio of the pole pair (from the denominator). */
  wn: number;
  zeta: number;
}

const EPS = 1e-9;

export function poles(spec: SystemSpec): [Cx, Cx] {
  if (spec.mode === "complex") {
    const w = Math.abs(spec.omega);
    return [cx(spec.sigma, w), cx(spec.sigma, -w)];
  }
  return [cx(spec.p1), cx(spec.p2)];
}

/** Evaluate Σ c t^k e^{pt} (real part; imaginary parts cancel in conjugate pairs). */
export function evalTerms(terms: Term[], t: number): number {
  let s = 0;
  for (const { c, k, p } of terms) {
    const v = mul(c, cexp(scale(p, t)));
    s += (k === 1 ? t : 1) * v.re;
  }
  return s;
}

/** ∫_0^t of Σ c τ^k e^{pτ} dτ, in closed form. */
export function integrateTerms(terms: Term[], t: number): number {
  let s = 0;
  for (const { c, k, p } of terms) {
    const small = cabs(p) < EPS;
    if (k === 0) {
      const v = small ? scale(c, t) : mul(c, div(sub(cexp(scale(p, t)), cx(1)), p));
      s += v.re;
    } else {
      // ∫ τ e^{pτ} = (e^{pt}(pt - 1) + 1) / p^2
      const v = small
        ? scale(c, (t * t) / 2)
        : mul(c, div(add(mul(cexp(scale(p, t)), sub(scale(p, t), cx(1))), cx(1)), mul(p, p)));
      s += v.re;
    }
  }
  return s;
}

export function classify(ps: [Cx, Cx], repeated: boolean): "stable" | "marginal" | "unstable" {
  const maxRe = Math.max(ps[0].re, ps[1].re);
  if (maxRe < -EPS) return "stable";
  if (maxRe > EPS) return "unstable";
  // a pole on the imaginary axis: simple → marginal, repeated → unstable (t e^{iωt} grows)
  return repeated ? "unstable" : "marginal";
}

export function buildSystem(spec: SystemSpec): PzSystem {
  const ps = poles(spec);
  const [p1, p2] = ps;
  const a1 = -(p1.re + p2.re);
  const a0 = mul(p1, p2).re;
  const z = spec.zero;
  let K = 1;
  if (Math.abs(a0) > EPS) {
    if (z === null) K = a0;
    else if (Math.abs(z) > EPS) K = a0 / -z;
  }
  const num = (s: Cx): Cx => (z === null ? cx(K) : scale(sub(s, cx(z)), K));
  const H = (s: Cx): Cx => div(num(s), mul(sub(s, p1), sub(s, p2)));
  const repeated = cabs(sub(p1, p2)) < 1e-6;

  let impulse: Term[];
  if (repeated) {
    const p = scale(add(p1, p2), 0.5);
    // K(s - z)/(s - p)^2 = K/(s - p) + K(p - z)/(s - p)^2 ;  K/(s - p)^2
    impulse =
      z === null
        ? [{ c: cx(K), k: 1, p }]
        : [
            { c: cx(K), k: 0, p },
            { c: scale(sub(p, cx(z)), K), k: 1, p },
          ];
  } else {
    // residues at simple poles: R1 = num(p1)/(p1 - p2), R2 = num(p2)/(p2 - p1)
    impulse = [
      { c: div(num(p1), sub(p1, p2)), k: 0, p: p1 },
      { c: div(num(p2), sub(p2, p1)), k: 0, p: p2 },
    ];
  }
  const wn = Math.sqrt(Math.abs(a0));
  const zeta = wn > EPS ? a1 / (2 * wn) : 0;
  return {
    poles: ps,
    zero: z,
    K,
    a1,
    a0,
    repeated,
    impulse,
    H,
    h: (t) => evalTerms(impulse, t),
    step: (t) => integrateTerms(impulse, t),
    stability: classify(ps, repeated),
    wn,
    zeta,
  };
}

/** |H(iω)| */
export function magnitude(sys: PzSystem, w: number): number {
  return cabs(sys.H(cx(0, w)));
}

/** Percent overshoot of the step response of a standard underdamped pair with no zero: 100 exp(-ζπ/√(1-ζ²)). */
export function overshootFormula(zeta: number): number {
  if (zeta <= 0 || zeta >= 1) return zeta >= 1 ? 0 : Infinity;
  return 100 * Math.exp((-zeta * Math.PI) / Math.sqrt(1 - zeta * zeta));
}
