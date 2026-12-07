/**
 * Driven damped oscillator m x'' + gamma x' + k x = F0 cos(omega t) (pure, unit-tested).
 * The same numbers describe a series RLC circuit: L q'' + R q' + q / C = E0 cos(omega t).
 */
import { solveIvp } from "./charroots";

export interface SteadyState {
  /** x_p = A cos(omega t) + B sin(omega t) = amplitude * cos(omega t - phase). */
  A: number;
  B: number;
  amplitude: number;
  /** Phase lag in [0, pi]: how far the response trails the drive, in radians. */
  phase: number;
  /** True for the undamped drive exactly at omega0 (x_p = F0 t sin(omega t) / (2 m omega), unbounded). */
  resonant: boolean;
}

/** Gain |x_p| / F0 = 1 / sqrt((k - m w^2)^2 + (gamma w)^2). Infinite at undamped resonance. */
export function gain(m: number, gamma: number, k: number, omega: number): number {
  const re = k - m * omega * omega;
  const im = gamma * omega;
  const d = Math.hypot(re, im);
  return d === 0 ? Infinity : 1 / d;
}

/** The steady-state (particular) response to F0 cos(omega t). */
export function steadyState(m: number, gamma: number, k: number, F0: number, omega: number): SteadyState {
  const re = k - m * omega * omega;
  const im = gamma * omega;
  const D = re * re + im * im;
  if (D <= 1e-14 * (k * k + 1e-300)) {
    // Undamped drive at the natural frequency: no bounded periodic response.
    return { A: 0, B: 0, amplitude: Infinity, phase: Math.PI / 2, resonant: true };
  }
  const A = (F0 * re) / D;
  const B = (F0 * im) / D;
  return { A, B, amplitude: Math.abs(F0) / Math.sqrt(D), phase: Math.atan2(im, re), resonant: false };
}

/** Practical resonance: the drive frequency maximizing the gain, or null when gamma^2 >= 2 k m (no peak). */
export function practicalResonance(m: number, gamma: number, k: number): number | null {
  const w2 = k / m - (gamma * gamma) / (2 * m * m);
  return w2 > 0 ? Math.sqrt(w2) : null;
}

/** Natural frequency omega0 = sqrt(k / m), damping ratio zeta and quality factor Q = sqrt(k m) / gamma. */
export function oscillatorParams(m: number, gamma: number, k: number) {
  const omega0 = Math.sqrt(k / m);
  const zeta = gamma / (2 * Math.sqrt(k * m));
  const Q = gamma > 0 ? Math.sqrt(k * m) / gamma : Infinity;
  return { omega0, zeta, Q };
}

export interface DrivenResponse {
  steady: SteadyState;
  /** Total solution with x(0) = x0, x'(0) = v0. */
  x: (t: number) => number;
  /** The particular (steady-state) part; for undamped resonance, the growing t sin(omega t) term. */
  xp: (t: number) => number;
  /** The homogeneous (transient) part, x - xp. */
  xc: (t: number) => number;
}

/** Solve m x'' + gamma x' + k x = F0 cos(omega t), x(0) = x0, x'(0) = v0, by x = xc + xp. */
export function drivenResponse(
  m: number,
  gamma: number,
  k: number,
  F0: number,
  omega: number,
  x0 = 0,
  v0 = 0,
): DrivenResponse {
  const steady = steadyState(m, gamma, k, F0, omega);
  let xp: (t: number) => number;
  let xp0: number;
  let vp0: number;
  if (steady.resonant) {
    const c = F0 / (2 * m * omega);
    xp = (t) => c * t * Math.sin(omega * t);
    xp0 = 0;
    vp0 = 0;
  } else {
    const { A, B } = steady;
    xp = (t) => A * Math.cos(omega * t) + B * Math.sin(omega * t);
    xp0 = A;
    vp0 = B * omega;
  }
  const hom = solveIvp(m, gamma, k, x0 - xp0, v0 - vp0);
  return { steady, xp, xc: hom.y, x: (t) => hom.y(t) + xp(t) };
}
