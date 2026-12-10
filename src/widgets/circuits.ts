/**
 * Electromagnetism and circuits (pure, unit-tested): magnetic fields of wires, loops and solenoids,
 * motional EMF of a loop pulled through a field, RC / RL / LC / RLC transients and the series RLC phasor model.
 * SI units throughout (A, m, T, Ω, F, H, V, s, Hz).
 */

/** Vacuum permeability μ0 (T·m/A). */
export const MU0 = 4 * Math.PI * 1e-7;

// ---------------------------------------------------------------------------
// Magnetic fields
// ---------------------------------------------------------------------------

export type Vec3 = readonly [number, number, number];

/** Field magnitude a distance r from a long straight wire: B = μ0 I / (2π r). */
export function wireField(I: number, r: number): number {
  return (MU0 * I) / (2 * Math.PI * r);
}

/** Axial field of a circular loop (radius R) a distance x from its centre: B = μ0 I R² / (2 (R² + x²)^{3/2}). */
export function loopAxisField(I: number, R: number, x: number): number {
  return (MU0 * I * R * R) / (2 * Math.pow(R * R + x * x, 1.5));
}

/** Far-field (dipole) approximation on the axis: B ≈ μ0 m / (2π |x|³) with m = I π R², i.e. μ0 I R² / (2|x|³). */
export function dipoleAxisField(I: number, R: number, x: number): number {
  return (MU0 * I * R * R) / (2 * Math.pow(Math.abs(x), 3));
}

/** Turns per metre n = N / L. */
export function turnDensity(N: number, L: number): number {
  return N / L;
}

/** Ideal (infinite) solenoid field μ0 n I. */
export function idealSolenoidField(N: number, L: number, I: number): number {
  return MU0 * turnDensity(N, L) * I;
}

/**
 * Exact axial field of a finite solenoid (N turns, length L, radius R) centred at x = 0, running from -L/2 to L/2:
 * B = (μ0 n I / 2)(cos θ1 − cos θ2), where cos θ1 = (x + L/2)/√((x + L/2)² + R²) and cos θ2 = (x − L/2)/√((x − L/2)² + R²).
 */
export function solenoidAxisField(N: number, L: number, R: number, I: number, x: number): number {
  const a = x + L / 2;
  const b = x - L / 2;
  const c1 = a / Math.hypot(a, R);
  const c2 = b / Math.hypot(b, R);
  return 0.5 * MU0 * turnDensity(N, L) * I * (c1 - c2);
}

/**
 * Numerical Biot–Savart law for current I along the polyline `path` (in order): sums
 * dB = (μ0 I / 4π) dl × r / |r|³ over each segment, evaluated at the segment midpoint.
 */
export function biotSavart(path: readonly Vec3[], I: number, P: Vec3): [number, number, number] {
  let bx = 0;
  let by = 0;
  let bz = 0;
  for (let i = 1; i < path.length; i++) {
    const p0 = path[i - 1]!;
    const p1 = path[i]!;
    const dl = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]] as const;
    const rx = P[0] - (p0[0] + p1[0]) / 2;
    const ry = P[1] - (p0[1] + p1[1]) / 2;
    const rz = P[2] - (p0[2] + p1[2]) / 2;
    const r3 = Math.pow(rx * rx + ry * ry + rz * rz, 1.5);
    bx += (dl[1] * rz - dl[2] * ry) / r3;
    by += (dl[2] * rx - dl[0] * rz) / r3;
    bz += (dl[0] * ry - dl[1] * rx) / r3;
  }
  const k = (MU0 * I) / (4 * Math.PI);
  return [k * bx, k * by, k * bz];
}

// ---------------------------------------------------------------------------
// Faraday's law: a rectangular loop pulled through a field region
// ---------------------------------------------------------------------------

export interface FaradayParams {
  /** Field strength (T), pointing into the page inside 0 ≤ x ≤ D. */
  B: number;
  /** Width of the field region along the motion (m). */
  D: number;
  /** Loop width along the motion (m). */
  w: number;
  /** Loop side perpendicular to the motion: the edge that cuts field lines (m). */
  l: number;
  /** Loop resistance (Ω). */
  R: number;
  /** Constant pulling speed (m/s), in +x. */
  v: number;
  /** Position of the loop's leading (right) edge at t = 0 (m). */
  x0: number;
}

export type FaradayPhase = "before" | "entering" | "inside" | "spanning" | "leaving" | "after";

export interface FaradayState {
  /** Leading-edge position (m). */
  x: number;
  /** Length of the loop (along x) that is inside the field (m). */
  overlap: number;
  /** Flux Φ = B l · overlap (Wb), counted positive into the page. */
  flux: number;
  /** EMF = −dΦ/dt (V); positive means clockwise as seen from the front (the circulation whose normal points into the page). */
  emf: number;
  /** Induced current (A), same sign convention as emf. */
  current: number;
  /** Magnetic drag force along x (N): always opposes the motion, so ≤ 0 for v > 0. */
  force: number;
  /** Power dissipated in the loop, I²R (W), equal to the power the pulling agent supplies. */
  power: number;
  phase: FaradayPhase;
  /** Induced current direction as seen from the front. */
  direction: "ccw" | "cw" | "none";
}

/** Overlap of the loop [x − w, x] with the field region [0, D]. */
export function overlapLength(x: number, w: number, D: number): number {
  return Math.max(0, Math.min(x, D) - Math.max(x - w, 0));
}

/** Flux through the loop with leading edge at x. */
export function fluxAt(p: FaradayParams, x: number): number {
  return p.B * p.l * overlapLength(x, p.w, p.D);
}

/** Motional EMF magnitude for one edge cutting the field: B l v. */
export function motionalEmf(B: number, l: number, v: number): number {
  return B * l * v;
}

/** The full state of the loop at time t. */
export function faradayState(p: FaradayParams, t: number): FaradayState {
  const x = p.x0 + p.v * t;
  const overlap = overlapLength(x, p.w, p.D);
  const flux = p.B * p.l * overlap;
  // d(overlap)/dx: +1 from the leading edge if it is inside the region, −1 from the trailing edge if it is inside.
  const lead = x > 0 && x < p.D ? 1 : 0;
  const trail = x - p.w > 0 && x - p.w < p.D ? 1 : 0;
  const dOverlap = (lead - trail) * p.v;
  const emf = -p.B * p.l * dOverlap + 0; // + 0 turns -0 into 0
  const current = emf / p.R;
  // Force on the edges inside the field, F = I l × B: it always opposes the motion.
  const force = -Math.sign(p.v) * Math.abs(current * p.l * p.B) + 0;
  const power = current * current * p.R;
  const trailX = x - p.w;
  let phase: FaradayPhase;
  if (x <= 0) phase = "before";
  else if (trailX >= p.D) phase = "after";
  else if (trailX <= 0 && x >= p.D) phase = "spanning";
  else if (trailX <= 0) phase = "entering";
  else if (x >= p.D) phase = "leaving";
  else phase = "inside";
  const direction = Math.abs(emf) < 1e-15 ? "none" : emf > 0 ? "cw" : "ccw";
  return { x, overlap, flux, emf, current, force, power, phase, direction };
}

/** Time for the loop to pass completely from x0 to beyond the far side, plus the same margin on exit. */
export function faradayDuration(p: FaradayParams): number {
  const margin = -p.x0; // distance before entering
  return (margin + p.D + p.w + margin) / p.v;
}

// ---------------------------------------------------------------------------
// Transients: RC, RL, LC and series RLC
// ---------------------------------------------------------------------------

/** RC charging from 0 to V0: v_C = V0 (1 − e^{−t/RC}). */
export function rcCharge(V0: number, R: number, C: number, t: number): number {
  return V0 * (1 - Math.exp(-t / (R * C)));
}

/** Charging current i = (V0/R) e^{−t/RC}. */
export function rcChargeCurrent(V0: number, R: number, C: number, t: number): number {
  return (V0 / R) * Math.exp(-t / (R * C));
}

/** RC discharge from V0: v_C = V0 e^{−t/RC}. */
export function rcDischarge(V0: number, R: number, C: number, t: number): number {
  return V0 * Math.exp(-t / (R * C));
}

/** RL current rise I = (V0/R)(1 − e^{−Rt/L}). */
export function rlCurrent(V0: number, R: number, L: number, t: number): number {
  return (V0 / R) * (1 - Math.exp((-R * t) / L));
}

/** Inductor voltage during the RL rise, v_L = V0 e^{−Rt/L}. */
export function rlInductorVoltage(V0: number, R: number, L: number, t: number): number {
  return V0 * Math.exp((-R * t) / L);
}

/** Time constant: RC, or L/R. */
export function tauRC(R: number, C: number): number {
  return R * C;
}
export function tauRL(R: number, L: number): number {
  return L / R;
}

/** 1 − 1/e ≈ 0.632: the fraction reached after one time constant. */
export const ONE_TAU_FRACTION = 1 - Math.exp(-1);

export type Damping = "undamped" | "underdamped" | "critical" | "overdamped";

/** Critical resistance 2√(L/C) for a series RLC. */
export function criticalResistance(L: number, C: number): number {
  return 2 * Math.sqrt(L / C);
}

/** Classify the series RLC natural response by comparing R with 2√(L/C) (relative tolerance `tol` counts as critical). */
export function classifyRLC(R: number, L: number, C: number, tol = 1e-9): Damping {
  const Rc = criticalResistance(L, C);
  if (R === 0) return "undamped";
  if (Math.abs(R - Rc) <= tol * Rc) return "critical";
  return R < Rc ? "underdamped" : "overdamped";
}

export interface RLCNatural {
  damping: Damping;
  /** Neper frequency α = R / 2L (1/s). */
  alpha: number;
  /** Undamped natural frequency ω0 = 1/√(LC) (rad/s). */
  omega0: number;
  /** Damped frequency √(ω0² − α²) for the underdamped case, else 0. */
  omegaD: number;
  /** Capacitor voltage (V). */
  v: (t: number) => number;
  /** Loop current i = C dv/dt (A); negative while the capacitor discharges. */
  i: (t: number) => number;
}

/**
 * Natural response of a series RLC: the capacitor starts at V0 with no current and discharges through R and L.
 * L q'' + R q' + q/C = 0, v = q/C, i = dq/dt. With R = 0 this is the LC oscillation v = V0 cos ω0 t.
 */
export function rlcNatural(V0: number, R: number, L: number, C: number): RLCNatural {
  const alpha = R / (2 * L);
  const omega0 = 1 / Math.sqrt(L * C);
  const damping = classifyRLC(R, L, C);
  if (damping === "undamped" || damping === "underdamped") {
    const wd = Math.sqrt(omega0 * omega0 - alpha * alpha);
    return {
      damping,
      alpha,
      omega0,
      omegaD: wd,
      v: (t) => V0 * Math.exp(-alpha * t) * (Math.cos(wd * t) + (alpha / wd) * Math.sin(wd * t)),
      i: (t) => (-V0 / (L * wd)) * Math.exp(-alpha * t) * Math.sin(wd * t),
    };
  }
  if (damping === "critical") {
    return {
      damping,
      alpha,
      omega0,
      omegaD: 0,
      v: (t) => V0 * Math.exp(-alpha * t) * (1 + alpha * t),
      i: (t) => (-V0 / L) * t * Math.exp(-alpha * t),
    };
  }
  const root = Math.sqrt(alpha * alpha - omega0 * omega0);
  const s1 = -alpha + root;
  const s2 = -alpha - root;
  return {
    damping,
    alpha,
    omega0,
    omegaD: 0,
    v: (t) => (V0 * (s2 * Math.exp(s1 * t) - s1 * Math.exp(s2 * t))) / (s2 - s1),
    i: (t) => ((V0 / L) * (Math.exp(s1 * t) - Math.exp(s2 * t))) / (s2 - s1),
  };
}

/** Classic fourth-order Runge–Kutta for y' = f(t, y) with vector y. Returns samples [t, y] including both ends. */
export function rk4Vec(
  f: (t: number, y: readonly number[]) => number[],
  y0: readonly number[],
  t0: number,
  t1: number,
  steps: number,
): { t: number; y: number[] }[] {
  const h = (t1 - t0) / steps;
  let y = [...y0];
  let t = t0;
  const out = [{ t, y: [...y] }];
  const add = (a: readonly number[], b: readonly number[], s: number) => a.map((v, k) => v + s * (b[k] ?? 0));
  for (let n = 0; n < steps; n++) {
    const k1 = f(t, y);
    const k2 = f(t + h / 2, add(y, k1, h / 2));
    const k3 = f(t + h / 2, add(y, k2, h / 2));
    const k4 = f(t + h, add(y, k3, h));
    y = y.map((v, k) => v + (h / 6) * ((k1[k] ?? 0) + 2 * (k2[k] ?? 0) + 2 * (k3[k] ?? 0) + (k4[k] ?? 0)));
    t = t0 + (n + 1) * h;
    out.push({ t, y: [...y] });
  }
  return out;
}

// ---------------------------------------------------------------------------
// AC: series RLC phasors
// ---------------------------------------------------------------------------

export interface SeriesAC {
  omega: number;
  XL: number;
  XC: number;
  /** Impedance magnitude √(R² + (X_L − X_C)²) (Ω). */
  Z: number;
  /** Phase of the source voltage ahead of the current, atan((X_L − X_C)/R) (rad). */
  phi: number;
  /** Current amplitude V0 / Z (A). */
  I0: number;
  VR: number;
  VL: number;
  VC: number;
  /** Power factor cos φ. */
  pf: number;
  /** Average power ½ V0 I0 cos φ = ½ I0² R (W). */
  Pavg: number;
}

export function inductiveReactance(f: number, L: number): number {
  return 2 * Math.PI * f * L;
}

export function capacitiveReactance(f: number, C: number): number {
  return 1 / (2 * Math.PI * f * C);
}

/** Steady-state series RLC driven by V0 cos(2π f t). */
export function seriesAC(V0: number, R: number, L: number, C: number, f: number): SeriesAC {
  const XL = inductiveReactance(f, L);
  const XC = capacitiveReactance(f, C);
  const X = XL - XC;
  const Z = Math.hypot(R, X);
  const phi = Math.atan2(X, R);
  const I0 = V0 / Z;
  const pf = Math.cos(phi);
  return { omega: 2 * Math.PI * f, XL, XC, Z, phi, I0, VR: I0 * R, VL: I0 * XL, VC: I0 * XC, pf, Pavg: 0.5 * V0 * I0 * pf };
}

/** Resonant frequency f0 = 1 / (2π√(LC)) (Hz). */
export function resonantFrequency(L: number, C: number): number {
  return 1 / (2 * Math.PI * Math.sqrt(L * C));
}

/** Quality factor Q = (1/R)√(L/C) = ω0 L / R. */
export function qualityFactor(R: number, L: number, C: number): number {
  return Math.sqrt(L / C) / R;
}

/** Half-power (−3 dB) frequencies f1 < f0 < f2; their difference is the bandwidth R / (2π L) = f0 / Q. */
export function halfPowerFrequencies(R: number, L: number, C: number): { f1: number; f2: number; bandwidth: number } {
  const a = R / (2 * L);
  const w0 = 1 / Math.sqrt(L * C);
  const r = Math.sqrt(a * a + w0 * w0);
  const f1 = (r - a) / (2 * Math.PI);
  const f2 = (r + a) / (2 * Math.PI);
  return { f1, f2, bandwidth: f2 - f1 };
}

// ---------------------------------------------------------------------------
// Formatting helpers shared by the widgets
// ---------------------------------------------------------------------------

/** A tidy grid spacing (1, 2 or 5 × 10^k) giving about `target` lines over `span`. */
export function niceStep(span: number, target = 5): number {
  if (!(span > 0) || !Number.isFinite(span)) return 1;
  const raw = span / target;
  const p = 10 ** Math.floor(Math.log10(raw));
  const m = raw / p;
  return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p;
}

const PREFIXES: [number, string][] = [
  [1e9, "G"],
  [1e6, "M"],
  [1e3, "k"],
  [1, ""],
  [1e-3, "m"],
  [1e-6, "µ"],
  [1e-9, "n"],
  [1e-12, "p"],
];

/** Engineering notation with an SI prefix, e.g. si(0.0123, "A") → "12.3 mA". */
export function si(x: number, unit: string, digits = 3): string {
  if (!Number.isFinite(x)) return `∞ ${unit}`;
  if (x === 0) return `0 ${unit}`;
  const a = Math.abs(x);
  const [scale, pre] = PREFIXES.find(([s]) => a >= s * 0.9995) ?? PREFIXES[PREFIXES.length - 1]!;
  let txt = (x / scale).toPrecision(digits);
  if (txt.includes(".") && !txt.includes("e")) txt = txt.replace(/0+$/, "").replace(/\.$/, "");
  return `${txt} ${pre}${unit}`;
}
