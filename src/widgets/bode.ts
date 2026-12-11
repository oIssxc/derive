/**
 * Bode-plot numerics for the standard first- and second-order sections used by BodeExplorer.
 *
 *   lp1: wc / (s + wc)                    hp1: s / (s + wc)
 *   lp2: wc^2 / (s^2 + (wc/Q) s + wc^2)   hp2: s^2 / (s^2 + (wc/Q) s + wc^2)
 *   bp2: (wc/Q) s / (s^2 + (wc/Q) s + wc^2)   (peak gain 1 at wc)
 *
 * Exact magnitude (dB) and continuous phase (degrees), plus the straight-line asymptotes as
 * breakpoint lists in (log10 w, value) coordinates. Pure and unit-tested.
 */

export type BodeKind = "lp1" | "hp1" | "lp2" | "hp2" | "bp2";

export const isSecondOrder = (k: BodeKind) => k === "lp2" || k === "hp2" || k === "bp2";

export interface BodePoint {
  mag: number;
  db: number;
  phase: number; // degrees, continuous
}

const DEG = 180 / Math.PI;

/** Exact response at frequency w > 0 (rad/s). */
export function bodeAt(kind: BodeKind, wc: number, Q: number, w: number): BodePoint {
  let numMag: number;
  let numPhase: number; // degrees
  let denRe: number;
  let denIm: number;
  if (!isSecondOrder(kind)) {
    denRe = wc;
    denIm = w;
    if (kind === "lp1") {
      numMag = wc;
      numPhase = 0;
    } else {
      numMag = w;
      numPhase = 90;
    }
  } else {
    denRe = wc * wc - w * w;
    denIm = (wc / Q) * w;
    if (kind === "lp2") {
      numMag = wc * wc;
      numPhase = 0;
    } else if (kind === "hp2") {
      numMag = w * w;
      numPhase = 180;
    } else {
      numMag = (wc / Q) * w;
      numPhase = 90;
    }
  }
  // denIm >= 0 for w > 0, so atan2 lies in [0, pi]: continuous across the corner.
  const denPhase = Math.atan2(denIm, denRe) * DEG;
  const mag = numMag / Math.hypot(denRe, denIm);
  return { mag, db: 20 * Math.log10(mag), phase: numPhase - denPhase };
}

/** Straight-line magnitude asymptote (dB) at log10 frequency x. */
export function magAsymptote(kind: BodeKind, wc: number, Q: number, x: number): number {
  const u = x - Math.log10(wc); // decades from the corner
  switch (kind) {
    case "lp1":
      return u < 0 ? 0 : -20 * u;
    case "hp1":
      return u < 0 ? 20 * u : 0;
    case "lp2":
      return u < 0 ? 0 : -40 * u;
    case "hp2":
      return u < 0 ? 40 * u : 0;
    case "bp2":
      return -20 * Math.abs(u) - 20 * Math.log10(Q);
  }
}

/** Phase asymptote (degrees): straight in log w between the two transition frequencies. */
export function phaseAsymptote(kind: BodeKind, wc: number, Q: number, x: number): number {
  const u = x - Math.log10(wc);
  // First order: a decade either side. Second order: 10^(±zeta) either side, zeta = 1/(2Q).
  const half = isSecondOrder(kind) ? 1 / (2 * Q) : 1;
  const frac = Math.min(1, Math.max(0, (u + half) / (2 * half))); // 0 below, 1 above
  const ends: Record<BodeKind, [number, number]> = {
    lp1: [0, -90],
    hp1: [90, 0],
    lp2: [0, -180],
    hp2: [180, 0],
    bp2: [90, -90],
  };
  const [lo, hi] = ends[kind];
  return lo + (hi - lo) * frac;
}

/** Corner frequencies of the phase asymptote, as log10 w. */
export function phaseBreaks(kind: BodeKind, wc: number, Q: number): [number, number] {
  const half = isSecondOrder(kind) ? 1 / (2 * Q) : 1;
  return [Math.log10(wc) - half, Math.log10(wc) + half];
}

/** Peak of |H| for the second-order low-pass/high-pass (exists only for Q > 1/sqrt 2). */
export function resonantPeak(Q: number): { exists: boolean; db: number } {
  if (Q <= Math.SQRT1_2) return { exists: false, db: 0 };
  const m = Q / Math.sqrt(1 - 1 / (4 * Q * Q));
  return { exists: true, db: 20 * Math.log10(m) };
}

/** -3 dB bandwidth of the band-pass section, wc / Q. */
export const bandwidth = (wc: number, Q: number) => wc / Q;
