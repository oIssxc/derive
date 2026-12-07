/**
 * Oscillation, wave, Doppler and fluid-flow physics for the Oscillator, PendulumLab, WaveLab,
 * DopplerLab and VenturiTube widgets (pure, unit-tested). SI units throughout.
 */

/* ------------------------------------------------------------------ */
/* Mass on a spring                                                    */
/* ------------------------------------------------------------------ */

export interface SpringParams {
  /** Mass (kg). */
  m: number;
  /** Spring constant (N/m). */
  k: number;
  /** Damping coefficient (kg/s). */
  b: number;
  /** Drive amplitude (N). */
  F0: number;
  /** Drive angular frequency (rad/s). */
  wd: number;
}

/** Natural angular frequency ω0 = √(k/m). */
export function naturalOmega(m: number, k: number): number {
  return Math.sqrt(k / m);
}

/** Undamped period T = 2π√(m/k). */
export function springPeriod(m: number, k: number): number {
  return 2 * Math.PI * Math.sqrt(m / k);
}

export type DampingRegime = "undamped" | "underdamped" | "critical" | "overdamped";

/** Classify by the discriminant b² − 4mk (relative tolerance for "critical"). */
export function dampingRegime(m: number, k: number, b: number, tol = 1e-9): DampingRegime {
  if (b === 0) return "undamped";
  const disc = b * b - 4 * m * k;
  if (Math.abs(disc) <= tol * 4 * m * k) return "critical";
  return disc < 0 ? "underdamped" : "overdamped";
}

/** Decay rate γ = b/(2m): the envelope is A e^{−γt}. */
export function decayRate(m: number, b: number): number {
  return b / (2 * m);
}

/**
 * Closed-form solution of m x'' + b x' + k x = 0 with x(0) = x0, x'(0) = v0,
 * valid in every regime. Returns x(t).
 */
export function freeResponse(m: number, k: number, b: number, x0: number, v0: number): (t: number) => number {
  const g = b / (2 * m);
  const w0sq = k / m;
  const disc = g * g - w0sq;
  const scale = Math.max(w0sq, g * g);
  if (Math.abs(disc) <= 1e-12 * scale) {
    // Critical: x = (x0 + (v0 + γ x0) t) e^{−γt}
    return (t) => (x0 + (v0 + g * x0) * t) * Math.exp(-g * t);
  }
  if (disc < 0) {
    const wd = Math.sqrt(-disc);
    return (t) => Math.exp(-g * t) * (x0 * Math.cos(wd * t) + ((v0 + g * x0) / wd) * Math.sin(wd * t));
  }
  const s = Math.sqrt(disc);
  const r1 = -g + s;
  const r2 = -g - s;
  const c1 = (v0 - r2 * x0) / (r1 - r2);
  const c2 = x0 - c1;
  return (t) => c1 * Math.exp(r1 * t) + c2 * Math.exp(r2 * t);
}

/** Steady-state driven amplitude A(ω_d) = (F0/m)/√((ω0² − ω_d²)² + (bω_d/m)²). */
export function drivenAmplitude(p: SpringParams, wd = p.wd): number {
  const w0sq = p.k / p.m;
  return p.F0 / p.m / Math.sqrt((w0sq - wd * wd) ** 2 + ((p.b * wd) / p.m) ** 2);
}

/** Phase lag δ ∈ [0, π] of the steady state x = A cos(ω_d t − δ) behind the drive. */
export function drivenPhase(p: SpringParams, wd = p.wd): number {
  return Math.atan2((p.b * wd) / p.m, p.k / p.m - wd * wd);
}

/** Drive frequency that maximises A: √(ω0² − b²/(2m²)), or 0 when there is no peak. */
export function resonanceOmega(m: number, k: number, b: number): number {
  const v = k / m - (b * b) / (2 * m * m);
  return v > 0 ? Math.sqrt(v) : 0;
}

/**
 * RK4 for m x'' = F0 cos(ω_d t) − b x' − k x. Returns samples [t, x, v] with step h.
 */
export function simulateSpring(p: SpringParams, x0: number, v0: number, T: number, steps: number): [number, number, number][] {
  const h = T / steps;
  const acc = (t: number, x: number, v: number) => (p.F0 * Math.cos(p.wd * t) - p.b * v - p.k * x) / p.m;
  const out: [number, number, number][] = [[0, x0, v0]];
  let x = x0;
  let v = v0;
  let t = 0;
  for (let i = 0; i < steps; i++) {
    const k1x = v;
    const k1v = acc(t, x, v);
    const k2x = v + (h / 2) * k1v;
    const k2v = acc(t + h / 2, x + (h / 2) * k1x, k2x);
    const k3x = v + (h / 2) * k2v;
    const k3v = acc(t + h / 2, x + (h / 2) * k2x, k3x);
    const k4x = v + h * k3v;
    const k4v = acc(t + h, x + h * k3x, k4x);
    x += (h / 6) * (k1x + 2 * k2x + 2 * k3x + k4x);
    v += (h / 6) * (k1v + 2 * k2v + 2 * k3v + k4v);
    t += h;
    out.push([t, x, v]);
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Pendulum                                                            */
/* ------------------------------------------------------------------ */

export const G = 9.81;

/** Arithmetic–geometric mean of a, b > 0. */
export function agm(a: number, b: number): number {
  for (let i = 0; i < 60 && Math.abs(a - b) > 1e-15 * Math.abs(a); i++) {
    const an = (a + b) / 2;
    b = Math.sqrt(a * b);
    a = an;
  }
  return (a + b) / 2;
}

/** Complete elliptic integral of the first kind K(k) = π / (2 AGM(1, √(1 − k²))), modulus k ∈ [0, 1). */
export function ellipticK(k: number): number {
  return Math.PI / (2 * agm(1, Math.sqrt(1 - k * k)));
}

/** Small-angle period 2π√(L/g). */
export function smallAnglePeriod(L: number, g = G): number {
  return 2 * Math.PI * Math.sqrt(L / g);
}

/** Exact period of a pendulum released from rest at θ0 (rad): 4√(L/g) K(sin(θ0/2)). */
export function pendulumPeriod(L: number, theta0: number, g = G): number {
  return 4 * Math.sqrt(L / g) * ellipticK(Math.sin(Math.abs(theta0) / 2));
}

/** One RK4 step of θ'' = −(g/L) sin θ. */
export function pendulumStep(theta: number, omega: number, h: number, L: number, g = G): [number, number] {
  const a = (th: number) => -(g / L) * Math.sin(th);
  const k1t = omega;
  const k1w = a(theta);
  const k2t = omega + (h / 2) * k1w;
  const k2w = a(theta + (h / 2) * k1t);
  const k3t = omega + (h / 2) * k2w;
  const k3w = a(theta + (h / 2) * k2t);
  const k4t = omega + h * k3w;
  const k4w = a(theta + h * k3t);
  return [theta + (h / 6) * (k1t + 2 * k2t + 2 * k3t + k4t), omega + (h / 6) * (k1w + 2 * k2w + 2 * k3w + k4w)];
}

/** RK4 trajectory of the nonlinear pendulum from rest at θ0: samples [t, θ, ω]. */
export function simulatePendulum(L: number, theta0: number, T: number, steps: number, g = G): [number, number, number][] {
  const h = T / steps;
  let th = theta0;
  let w = 0;
  const out: [number, number, number][] = [[0, th, w]];
  for (let i = 1; i <= steps; i++) {
    [th, w] = pendulumStep(th, w, h, L, g);
    out.push([i * h, th, w]);
  }
  return out;
}

/**
 * Period measured from the RK4 integration: time of the first return to ω = 0 on the
 * opposite side is half a period (found by linear interpolation of ω).
 */
export function numericalPeriod(L: number, theta0: number, g = G, h = 1e-4): number {
  if (Math.abs(theta0) < 1e-9) return smallAnglePeriod(L, g);
  let th = theta0;
  let w = 0;
  let t = 0;
  // Move off the start so the initial ω = 0 is not counted.
  [th, w] = pendulumStep(th, w, h, L, g);
  t += h;
  const sign = Math.sign(w) || -1;
  for (let i = 0; i < 1e8; i++) {
    const [th2, w2] = pendulumStep(th, w, h, L, g);
    if (Math.sign(w2) !== sign && w2 !== 0) {
      const frac = w / (w - w2);
      return 2 * (t + frac * h);
    }
    th = th2;
    w = w2;
    t += h;
  }
  return NaN;
}

/** Energy per unit mass: ½ L² ω² + g L (1 − cos θ). */
export function pendulumEnergy(L: number, theta: number, omega: number, g = G): number {
  return 0.5 * L * L * omega * omega + g * L * (1 - Math.cos(theta));
}

/* ------------------------------------------------------------------ */
/* Waves on a string                                                   */
/* ------------------------------------------------------------------ */

/** Wave number k = 2π/λ. */
export function waveNumber(lambda: number): number {
  return (2 * Math.PI) / lambda;
}

/** Angular frequency ω = 2πf. */
export function angularFrequency(f: number): number {
  return 2 * Math.PI * f;
}

/** Wave speed v = fλ. */
export function waveSpeed(f: number, lambda: number): number {
  return f * lambda;
}

/** Traveling wave y = A sin(kx − ωt). */
export function travelingWave(A: number, lambda: number, f: number): (x: number, t: number) => number {
  const k = waveNumber(lambda);
  const w = angularFrequency(f);
  return (x, t) => A * Math.sin(k * x - w * t);
}

/** n-th harmonic frequency of a string of length L fixed at both ends: f_n = n v/(2L). */
export function harmonicFrequency(n: number, v: number, L: number): number {
  return (n * v) / (2 * L);
}

/** Standing wave y = 2A sin(nπx/L) cos(ω_n t) on a string fixed at x = 0 and x = L. */
export function standingWave(A: number, n: number, L: number, v: number): (x: number, t: number) => number {
  const k = (n * Math.PI) / L;
  const w = angularFrequency(harmonicFrequency(n, v, L));
  return (x, t) => 2 * A * Math.sin(k * x) * Math.cos(w * t);
}

/** Node positions x = jL/n, j = 0..n. */
export function standingNodes(n: number, L: number): number[] {
  return Array.from({ length: n + 1 }, (_, j) => (j * L) / n);
}

/** Antinode positions x = (j + ½)L/n, j = 0..n−1. */
export function standingAntinodes(n: number, L: number): number[] {
  return Array.from({ length: n }, (_, j) => ((j + 0.5) * L) / n);
}

/** Beat frequency |f1 − f2|. */
export function beatFrequency(f1: number, f2: number): number {
  return Math.abs(f1 - f2);
}

/**
 * Envelope of A sin(2πf1 t) + A sin(2πf2 t + φ): |2A cos(π(f1 − f2)t − φ/2)|.
 * (From sin a + sin b = 2 sin((a+b)/2) cos((a−b)/2).)
 */
export function beatEnvelope(A: number, f1: number, f2: number, phi: number): (t: number) => number {
  return (t) => Math.abs(2 * A * Math.cos(Math.PI * (f1 - f2) * t - phi / 2));
}

/* ------------------------------------------------------------------ */
/* Doppler effect                                                      */
/* ------------------------------------------------------------------ */

/**
 * Frequency heard by a stationary listener when the source moves at vs through still air:
 * f' = f v/(v − vs) ahead, f v/(v + vs) behind. Ahead with vs ≥ v the sound never arrives
 * before the source does: returns null.
 */
export function dopplerFrequency(f: number, v: number, vs: number, where: "ahead" | "behind"): number | null {
  if (where === "behind") return (f * v) / (v + vs);
  if (vs >= v) return null;
  return (f * v) / (v - vs);
}

/** Mach cone half-angle sin θ = v/vs (only for vs > v), in radians. */
export function machAngle(v: number, vs: number): number | null {
  return vs > v ? Math.asin(v / vs) : null;
}

export interface Wavefront {
  /** Centre: where the source was when it emitted this front. */
  cx: number;
  /** Radius v·(t − t_emit). */
  r: number;
}

/**
 * Wavefronts present at time t for a source starting at x0 moving at vs, emitting one front every
 * `period` seconds since t = 0; keeps at most `max` most recent fronts.
 */
export function wavefronts(t: number, x0: number, vs: number, v: number, period: number, max = 40): Wavefront[] {
  const out: Wavefront[] = [];
  const last = Math.floor(t / period);
  for (let j = last; j >= 0 && out.length < max; j--) {
    const te = j * period;
    out.push({ cx: x0 + vs * te, r: v * (t - te) });
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Venturi tube                                                        */
/* ------------------------------------------------------------------ */

export interface VenturiResult {
  /** Speeds in the wide section and the throat (m/s). */
  v1: number;
  v2: number;
  /** Pressure drop P1 − P2 (Pa). */
  dP: number;
  /** Manometer height difference ΔP/(ρ_m g) (m) for a manometer liquid of density rhoM. */
  dh: number;
}

/**
 * Continuity v1A1 = v2A2 = Q and Bernoulli P1 + ½ρv1² = P2 + ½ρv2² for a horizontal pipe.
 * The manometer columns hold liquid of density rhoM (defaults to the flowing fluid).
 */
export function venturi(Q: number, A1: number, A2: number, rho: number, rhoM = rho, g = G): VenturiResult {
  const v1 = Q / A1;
  const v2 = Q / A2;
  const dP = 0.5 * rho * (v2 * v2 - v1 * v1);
  return { v1, v2, dP, dh: dP / (rhoM * g) };
}

/** Venturi meter equation: flow rate from a measured pressure drop. */
export function venturiFlowFromDrop(dP: number, A1: number, A2: number, rho: number): number {
  return A2 * Math.sqrt((2 * dP) / (rho * (1 - (A2 / A1) ** 2)));
}
