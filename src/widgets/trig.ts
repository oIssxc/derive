/** Pure numerics for the trig widgets (UnitCircle, SinusoidExplorer, VectorSum). */

const SPECIAL: Record<number, { cos: string; sin: string; tan: string }> = {
  0: { cos: "1", sin: "0", tan: "0" },
  30: { cos: "\\frac{\\sqrt3}{2}", sin: "\\frac12", tan: "\\frac{\\sqrt3}{3}" },
  45: { cos: "\\frac{\\sqrt2}{2}", sin: "\\frac{\\sqrt2}{2}", tan: "1" },
  60: { cos: "\\frac12", sin: "\\frac{\\sqrt3}{2}", tan: "\\sqrt3" },
  90: { cos: "0", sin: "1", tan: "\\text{undefined}" },
};

const neg = (s: string) => (s === "0" ? "0" : s === "\\text{undefined}" ? s : `-${s}`);

/** Normalize degrees into [0, 360). */
export function normDeg(deg: number): number {
  const d = ((deg % 360) + 360) % 360;
  return Math.abs(d - 360) < 1e-9 ? 0 : d;
}

/** Quadrant 1-4, or 0 when the terminal side lies on an axis. */
export function quadrant(deg: number): 0 | 1 | 2 | 3 | 4 {
  const d = normDeg(deg);
  if (d % 90 === 0) return 0;
  return (Math.floor(d / 90) + 1) as 1 | 2 | 3 | 4;
}

/** Reference angle in degrees, in [0, 90]. */
export function referenceAngle(deg: number): number {
  const d = normDeg(deg);
  if (d <= 90) return d;
  if (d <= 180) return 180 - d;
  if (d <= 270) return d - 180;
  return 360 - d;
}

/** Exact cos/sin/tan LaTeX for multiples of 30 and 45 degrees; null otherwise. */
export function exactTrig(deg: number): { cos: string; sin: string; tan: string } | null {
  const d = normDeg(Math.round(deg * 1e6) / 1e6);
  if (!Number.isInteger(d) || (d % 30 !== 0 && d % 45 !== 0)) return null;
  const r = referenceAngle(d);
  const base = SPECIAL[r]!;
  const cs = d > 90 && d < 270 ? -1 : 1;
  const ss = d > 180 ? -1 : 1;
  const cos = cs < 0 ? neg(base.cos) : base.cos;
  const sin = ss < 0 ? neg(base.sin) : base.sin;
  let tan = base.tan;
  if (r === 90) tan = "\\text{undefined}";
  else if (cs * ss < 0) tan = neg(base.tan);
  return { cos, sin, tan };
}

/** Radian label as a multiple of pi when the angle is a multiple of 15 degrees. */
export function radianTex(deg: number): string {
  const d = Math.round(deg * 1e6) / 1e6;
  if (!Number.isInteger(d) || d % 15 !== 0) return (d * Math.PI / 180).toFixed(3);
  if (d === 0) return "0";
  const g = gcd(Math.abs(d), 180);
  const num = d / g;
  const den = 180 / g;
  const top = num === 1 ? "\\pi" : num === -1 ? "-\\pi" : `${num}\\pi`;
  return den === 1 ? top : `\\frac{${top}}{${den}}`;
}

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}

export interface SinusoidInfo {
  amplitude: number;
  period: number;
  frequency: number;
  /** Horizontal shift: y = A sin(B(x - shift)) + D. */
  shift: number;
  midline: number;
  max: number;
  min: number;
}

/** y = A sin(Bx - C) + D. */
export function sinusoidInfo(A: number, B: number, C: number, D: number): SinusoidInfo {
  if (B === 0) throw new Error("B must be nonzero");
  const amplitude = Math.abs(A);
  const period = (2 * Math.PI) / Math.abs(B);
  return { amplitude, period, frequency: 1 / period, shift: C / B, midline: D, max: D + amplitude, min: D - amplitude };
}

/** Sum of two vectors given in polar form (magnitude, angle in degrees). Returns components and polar form of the sum. */
export function vectorSum(m1: number, a1: number, m2: number, a2: number) {
  const r = Math.PI / 180;
  const x = m1 * Math.cos(a1 * r) + m2 * Math.cos(a2 * r);
  const y = m1 * Math.sin(a1 * r) + m2 * Math.sin(a2 * r);
  const mag = Math.hypot(x, y);
  const ang = mag < 1e-12 ? 0 : normDeg(Math.atan2(y, x) / r);
  return { x, y, mag, ang };
}
