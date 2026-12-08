/**
 * Separation-of-variables numerics for the HeatRod and StringModes widgets (pure, unit-tested).
 * Everything lives on 0 <= x <= 1 (L = 1) in dimensionless time:
 *   heat  u_t = u_xx   (tau = k t / L^2),
 *   wave  u_tt = u_xx  (tau = c t / L, one period is tau = 2).
 */

export type Profile = "uniform" | "hat" | "step" | "ramp";
export type HeatBc = "dirichlet" | "insulated" | "fixed";

/** Initial temperature profiles on [0, 1], peak 1. */
export function profile(p: Profile, x: number): number {
  switch (p) {
    case "uniform":
      return 1;
    case "hat":
      return 1 - Math.abs(2 * x - 1);
    case "step":
      return x > 0.25 && x < 0.5 ? 1 : 0;
    case "ramp":
      return x;
  }
}

/** Midpoint rule for ∫_0^1 g; fine enough for jumps (error O(1/m)). */
export function integrate01(g: (x: number) => number, m = 4000): number {
  const h = 1 / m;
  let s = 0;
  for (let i = 0; i < m; i++) s += g((i + 0.5) * h);
  return s * h;
}

/** Sine coefficients b_n = 2∫_0^1 f(x) sin(nπx) dx, n = 1..N (index 0 unused, kept 0). */
export function sineCoeffs(f: (x: number) => number, N: number, m = 4000): number[] {
  const out = [0];
  for (let n = 1; n <= N; n++) out.push(2 * integrate01((x) => f(x) * Math.sin(n * Math.PI * x), m));
  return out;
}

/** Cosine coefficients a_n = 2∫_0^1 f(x) cos(nπx) dx, n = 0..N (a_0 is twice the average). */
export function cosineCoeffs(f: (x: number) => number, N: number, m = 4000): number[] {
  const out: number[] = [];
  for (let n = 0; n <= N; n++) out.push(2 * integrate01((x) => f(x) * Math.cos(n * Math.PI * x), m));
  return out;
}

export interface HeatSolution {
  /** u(x, tau). */
  u: (x: number, tau: number) => number;
  /** The steady state v(x) = lim u as tau → ∞. */
  steady: (x: number) => number;
  /** Mode amplitudes at time tau: |c_n| e^{-n²π² tau}, n = 1..N (index 0 is the constant mode for insulated ends). */
  modes: (tau: number) => number[];
}

/**
 * Heat equation on a unit rod with initial profile f.
 * dirichlet: u(0) = u(1) = 0; insulated: u_x(0) = u_x(1) = 0; fixed: u(0) = T1, u(1) = T2
 * (solved as the steady line v plus a sine series for f - v).
 */
export function heatSolution(f: (x: number) => number, bc: HeatBc, N = 60, T1 = 0, T2 = 0): HeatSolution {
  if (bc === "insulated") {
    const a = cosineCoeffs(f, N);
    const u = (x: number, tau: number) => {
      let s = a[0]! / 2;
      for (let n = 1; n <= N; n++) s += a[n]! * Math.exp(-n * n * Math.PI * Math.PI * tau) * Math.cos(n * Math.PI * x);
      return s;
    };
    return {
      u,
      steady: () => a[0]! / 2,
      modes: (tau) => a.map((c, n) => Math.abs(n === 0 ? c / 2 : c) * Math.exp(-n * n * Math.PI * Math.PI * tau)),
    };
  }
  const lo = bc === "fixed" ? T1 : 0;
  const hi = bc === "fixed" ? T2 : 0;
  const steady = (x: number) => lo + (hi - lo) * x;
  const b = sineCoeffs((x) => f(x) - steady(x), N);
  const u = (x: number, tau: number) => {
    let s = steady(x);
    for (let n = 1; n <= N; n++) s += b[n]! * Math.exp(-n * n * Math.PI * Math.PI * tau) * Math.sin(n * Math.PI * x);
    return s;
  };
  return { u, steady, modes: (tau) => b.map((c, n) => Math.abs(c) * Math.exp(-n * n * Math.PI * Math.PI * tau)) };
}

/** Plucked string: triangle of height h with its peak at x = p (0 < p < 1). */
export function pluck(p: number, h = 1) {
  return (x: number) => (x <= p ? (h * x) / p : (h * (1 - x)) / (1 - p));
}

/** Struck string: initial velocity v0 on the interval |x - p| < w/2, zero elsewhere. */
export function strike(p: number, w: number, v0 = 1) {
  return (x: number) => (Math.abs(x - p) < w / 2 ? v0 : 0);
}

/** Odd 2-periodic extension of g from [0, 1]. */
export function oddExt(g: (x: number) => number, x: number): number {
  const r = x - 2 * Math.floor(x / 2); // in [0, 2)
  return r <= 1 ? g(r) : -g(2 - r);
}

/**
 * Wave equation u_tt = u_xx on [0, 1], fixed ends, u(x, 0) = f, u_t(x, 0) = g:
 *   u = Σ (b_n cos nπτ + B_n sin nπτ) sin nπx,  b_n = sine coeffs of f,  B_n = (sine coeffs of g)/(nπ).
 */
export function waveModes(f: (x: number) => number, g: (x: number) => number, N = 60) {
  const b = sineCoeffs(f, N);
  const gb = sineCoeffs(g, N);
  const B = gb.map((c, n) => (n === 0 ? 0 : c / (n * Math.PI)));
  const u = (x: number, tau: number) => {
    let s = 0;
    for (let n = 1; n <= N; n++) s += (b[n]! * Math.cos(n * Math.PI * tau) + B[n]! * Math.sin(n * Math.PI * tau)) * Math.sin(n * Math.PI * x);
    return s;
  };
  /** Amplitude of mode n: sqrt(b_n² + B_n²). */
  const amps = b.map((c, n) => Math.hypot(c, B[n]!));
  return { u, b, B, amps };
}

/**
 * d'Alembert for a string released from rest (g = 0): u = ½[F(x - τ) + F(x + τ)], F the odd 2-periodic extension of f.
 * Returns the right- and left-moving halves too.
 */
export function dalembert(f: (x: number) => number, x: number, tau: number) {
  const right = 0.5 * oddExt(f, x - tau);
  const left = 0.5 * oddExt(f, x + tau);
  return { u: right + left, right, left };
}
