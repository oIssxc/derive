/**
 * Pure numerics for the Complex Numbers & Phasors widgets (unit-tested in tests/unit/phasor.test.ts):
 * complex arithmetic (ComplexPlane), phasor sums of sinusoids (PhasorSum) and AC power (PowerTriangle).
 */

export type C = [number, number]; // re, im

export const cAdd = (a: C, b: C): C => [a[0] + b[0], a[1] + b[1]];
export const cSub = (a: C, b: C): C => [a[0] - b[0], a[1] - b[1]];
export const cMul = (a: C, b: C): C => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
export const cConj = (a: C): C => [a[0], -a[1]];
export const cAbs = (a: C) => Math.hypot(a[0], a[1]);
/** Angle in radians in (-π, π]. */
export const cArg = (a: C) => Math.atan2(a[1], a[0]);

export function cDiv(a: C, b: C): C {
  const d = b[0] * b[0] + b[1] * b[1];
  if (d === 0) throw new Error("division by zero");
  return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d];
}

export const fromPolar = (r: number, thetaRad: number): C => [r * Math.cos(thetaRad), r * Math.sin(thetaRad)];

export const deg = (rad: number) => (rad * 180) / Math.PI;
export const rad = (d: number) => (d * Math.PI) / 180;

/** "3 + 4j" style rectangular text (engineers' j), two decimals, trailing zeros dropped. */
export function rectText([x, y]: C): string {
  const f = (v: number) => (Math.abs(v) < 5e-3 ? "0" : v.toFixed(2).replace(/\.?0+$/, ""));
  if (Math.abs(y) < 5e-3) return f(x);
  if (Math.abs(x) < 5e-3) return `${f(y)}j`;
  return `${f(x)} ${y < 0 ? "−" : "+"} ${f(Math.abs(y))}j`;
}

/** "5∠53.1°" polar text. */
export function polarText(z: C): string {
  const r = cAbs(z);
  if (r < 5e-3) return "0";
  return `${r.toFixed(2).replace(/\.?0+$/, "")}∠${deg(cArg(z)).toFixed(1)}°`;
}

/** The sinusoid A cos(ωt + φ) carried by a phasor A∠φ. */
export const sinusoid = (P: C, omega: number, t: number) => cAbs(P) * Math.cos(omega * t + cArg(P));

/** Sum of same-frequency sinusoids as one phasor. */
export const phasorSum = (ps: C[]): C => ps.reduce(cAdd, [0, 0]);

/**
 * AC power for a load Z = R + jX driven by an RMS voltage V (V∠0).
 * Returns I (RMS phasor), S = V I* (VA), P, Q, |S| and the power factor (lagging when Q > 0).
 */
export function acPower(Vrms: number, Z: C) {
  const I = cDiv([Vrms, 0], Z);
  const S = cMul([Vrms, 0], cConj(I));
  const P = S[0];
  const Q = S[1];
  const mag = cAbs(S);
  return { I, S, P, Q, mag, pf: mag === 0 ? 1 : P / mag, lagging: Q > 0 };
}

/** Shunt capacitance (farads) that raises the power factor of load power P, Q at RMS voltage V and frequency f to pfTarget (lagging). */
export function correctionCapacitor(P: number, Q: number, Vrms: number, f: number, pfTarget: number): number {
  const Qnew = P * Math.tan(Math.acos(pfTarget));
  const Qc = Q - Qnew;
  if (Qc <= 0) return 0;
  return Qc / (2 * Math.PI * f * Vrms * Vrms);
}
