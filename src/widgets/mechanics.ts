/**
 * Classical mechanics numerics for the physics widgets (pure, no React, unit-tested):
 * 1D kinematics presets, 2D vectors, projectiles with and without quadratic drag (RK4),
 * blocks on an incline with static/kinetic friction, circular motion (uniform, banked, loop)
 * and falling with linear or quadratic drag.
 */

/** Standard gravitational acceleration used throughout (m/s²). */
export const G = 9.8;

/* ------------------------------------------------------------------ */
/* Generic helpers                                                     */
/* ------------------------------------------------------------------ */

/** Composite Simpson's rule on [a, b] with n (made even) subintervals. */
export function simpson(f: (x: number) => number, a: number, b: number, n = 200): number {
  if (a === b) return 0;
  const m = n % 2 === 0 ? n : n + 1;
  const h = (b - a) / m;
  let s = f(a) + f(b);
  for (let i = 1; i < m; i++) s += (i % 2 === 0 ? 2 : 4) * f(a + i * h);
  return (s * h) / 3;
}

export type State = number[];
export type Deriv = (t: number, y: State) => State;

/** One classical RK4 step for a system y' = f(t, y). */
export function rk4Step(f: Deriv, t: number, y: State, h: number): State {
  const k1 = f(t, y);
  const k2 = f(t + h / 2, y.map((v, i) => v + (h / 2) * (k1[i] ?? 0)));
  const k3 = f(t + h / 2, y.map((v, i) => v + (h / 2) * (k2[i] ?? 0)));
  const k4 = f(t + h, y.map((v, i) => v + h * (k3[i] ?? 0)));
  return y.map((v, i) => v + (h / 6) * ((k1[i] ?? 0) + 2 * (k2[i] ?? 0) + 2 * (k3[i] ?? 0) + (k4[i] ?? 0)));
}

/* ------------------------------------------------------------------ */
/* 1D kinematics (MotionGraphs)                                        */
/* ------------------------------------------------------------------ */

export type MotionPreset = "constant" | "brake" | "oscillate" | "jerk";

export interface MotionParams {
  /** initial velocity (m/s), constant/brake/jerk */
  v0: number;
  /** acceleration (m/s²): constant a; brake uses |a| as the deceleration; jerk uses it as a(0) */
  a: number;
  /** amplitude (m), oscillate */
  A: number;
  /** angular frequency (rad/s), oscillate */
  omega: number;
  /** jerk (m/s³), jerk */
  j: number;
}

export interface Motion {
  x: (t: number) => number;
  v: (t: number) => number;
  a: (t: number) => number;
  /** time window shown */
  tMax: number;
  /** TeX for x(t) */
  tex: string;
}

export const DEFAULT_MOTION: Record<MotionPreset, MotionParams> = {
  constant: { v0: 2, a: -1, A: 2, omega: 1.5, j: 0.5 },
  brake: { v0: 12, a: -4, A: 2, omega: 1.5, j: 0.5 },
  oscillate: { v0: 0, a: 0, A: 2, omega: 1.5, j: 0.5 },
  jerk: { v0: 0, a: -1, A: 2, omega: 1.5, j: 0.6 },
};

/** Build x(t), v(t), a(t) for a preset motion starting at x(0) (0, except oscillation: A). */
export function makeMotion(preset: MotionPreset, p: MotionParams, tMax = 6): Motion {
  switch (preset) {
    case "constant": {
      const { v0, a } = p;
      return {
        x: (t) => v0 * t + 0.5 * a * t * t,
        v: (t) => v0 + a * t,
        a: () => a,
        tMax,
        tex: "x(t) = v_0 t + \\tfrac12 a t^2",
      };
    }
    case "brake": {
      const v0 = Math.abs(p.v0);
      const d = Math.max(Math.abs(p.a), 1e-9);
      const ts = v0 / d;
      const xs = (v0 * v0) / (2 * d);
      return {
        x: (t) => (t < ts ? v0 * t - 0.5 * d * t * t : xs),
        v: (t) => (t < ts ? v0 - d * t : 0),
        a: (t) => (t < ts ? -d : 0),
        tMax,
        tex: "x(t) = v_0 t - \\tfrac12 d\\, t^2 \\ (t < v_0/d),\\ \\text{then } x = \\tfrac{v_0^2}{2d}",
      };
    }
    case "oscillate": {
      const { A, omega: w } = p;
      return {
        x: (t) => A * Math.cos(w * t),
        v: (t) => -A * w * Math.sin(w * t),
        a: (t) => -A * w * w * Math.cos(w * t),
        tMax,
        tex: "x(t) = A\\cos\\omega t",
      };
    }
    case "jerk": {
      const { v0, a: a0, j } = p;
      return {
        x: (t) => v0 * t + 0.5 * a0 * t * t + (j * t * t * t) / 6,
        v: (t) => v0 + a0 * t + 0.5 * j * t * t,
        a: (t) => a0 + j * t,
        tMax,
        tex: "x(t) = v_0 t + \\tfrac12 a_0 t^2 + \\tfrac16 j t^3",
      };
    }
  }
}

/** Stopping time and distance of a braking car (v0 > 0, deceleration d > 0). */
export function brakingStop(v0: number, d: number): { time: number; distance: number } {
  return { time: v0 / d, distance: (v0 * v0) / (2 * d) };
}

/* ------------------------------------------------------------------ */
/* 2D vectors (VectorAdder)                                            */
/* ------------------------------------------------------------------ */

export type Vec2 = [number, number];

export const vadd = (a: Vec2, b: Vec2): Vec2 => [a[0] + b[0], a[1] + b[1]];
export const vsub = (a: Vec2, b: Vec2): Vec2 => [a[0] - b[0], a[1] - b[1]];
export const vscale = (a: Vec2, k: number): Vec2 => [a[0] * k, a[1] * k];
export const dot = (a: Vec2, b: Vec2): number => a[0] * b[0] + a[1] * b[1];
export const mag = (a: Vec2): number => Math.hypot(a[0], a[1]);

/** Direction angle in degrees, measured counter-clockwise from +x, in [0, 360). */
export function angleDeg(a: Vec2): number {
  const d = (Math.atan2(a[1], a[0]) * 180) / Math.PI;
  return d < 0 ? d + 360 : d;
}

/** Angle between two vectors in degrees, in [0, 180]; NaN if either is zero. */
export function angleBetweenDeg(a: Vec2, b: Vec2): number {
  if (mag(a) === 0 || mag(b) === 0) return NaN;
  const cross = a[0] * b[1] - a[1] * b[0];
  return (Math.atan2(Math.abs(cross), dot(a, b)) * 180) / Math.PI;
}

/* ------------------------------------------------------------------ */
/* Projectiles (ProjectileLab)                                         */
/* ------------------------------------------------------------------ */

export interface Launch {
  /** launch speed (m/s) */
  v0: number;
  /** launch angle (degrees above horizontal) */
  angleDeg: number;
  /** launch height (m) */
  h0: number;
  /** gravitational acceleration (m/s²) */
  g?: number;
}

const rad = (deg: number) => (deg * Math.PI) / 180;

/** Closed-form vacuum projectile: time of flight, range, apex height and the apex time. */
export function vacuumProjectile({ v0, angleDeg: th, h0, g = G }: Launch) {
  const vx = v0 * Math.cos(rad(th));
  const vy = v0 * Math.sin(rad(th));
  const tFlight = (vy + Math.sqrt(vy * vy + 2 * g * h0)) / g;
  const tApex = Math.max(0, vy / g);
  const maxHeight = h0 + (vy > 0 ? (vy * vy) / (2 * g) : 0);
  return {
    vx,
    vy,
    tFlight,
    range: vx * tFlight,
    maxHeight,
    tApex,
    pos: (t: number): Vec2 => [vx * t, h0 + vy * t - 0.5 * g * t * t],
    vel: (t: number): Vec2 => [vx, vy - g * t],
  };
}

/** Level-ground range formula R = v² sin 2θ / g. */
export function levelRange(v0: number, angleDeg: number, g = G): number {
  return (v0 * v0 * Math.sin(2 * rad(angleDeg))) / g;
}

export interface TrajPoint {
  t: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
}

/**
 * Projectile with quadratic air drag a = −k|v|v − g ŷ (k = b/m in 1/m), integrated with RK4
 * until it lands (y = 0, landing point found by linear interpolation of the last step).
 */
export function dragTrajectory(launch: Launch, k: number, dt = 0.005, tCap = 60): TrajPoint[] {
  const g = launch.g ?? G;
  const f: Deriv = (_t, s) => {
    const vx = s[2] ?? 0;
    const vy = s[3] ?? 0;
    const sp = Math.hypot(vx, vy);
    return [vx, vy, -k * sp * vx, -g - k * sp * vy];
  };
  let s: State = [0, launch.h0, launch.v0 * Math.cos(rad(launch.angleDeg)), launch.v0 * Math.sin(rad(launch.angleDeg))];
  let t = 0;
  const pts: TrajPoint[] = [{ t, x: s[0] ?? 0, y: s[1] ?? 0, vx: s[2] ?? 0, vy: s[3] ?? 0 }];
  while (t < tCap) {
    const n = rk4Step(f, t, s, dt);
    const y0 = s[1] ?? 0;
    const y1 = n[1] ?? 0;
    if (y1 < 0 && t > 0) {
      const r = y0 / (y0 - y1);
      const lerp = (i: number) => (s[i] ?? 0) + r * ((n[i] ?? 0) - (s[i] ?? 0));
      pts.push({ t: t + r * dt, x: lerp(0), y: 0, vx: lerp(2), vy: lerp(3) });
      return pts;
    }
    s = n;
    t += dt;
    pts.push({ t, x: s[0] ?? 0, y: s[1] ?? 0, vx: s[2] ?? 0, vy: s[3] ?? 0 });
  }
  return pts;
}

/** Summary of a sampled trajectory: range, max height, flight time. */
export function trajSummary(pts: TrajPoint[]) {
  const last = pts[pts.length - 1];
  let maxHeight = -Infinity;
  for (const p of pts) maxHeight = Math.max(maxHeight, p.y);
  return { range: last?.x ?? 0, maxHeight, tFlight: last?.t ?? 0 };
}

/** Linearly interpolated state of a sampled trajectory at time t (clamped). */
export function trajAt(pts: TrajPoint[], t: number): TrajPoint {
  const first = pts[0];
  const last = pts[pts.length - 1];
  if (!first || !last) return { t: 0, x: 0, y: 0, vx: 0, vy: 0 };
  if (t <= first.t) return first;
  if (t >= last.t) return last;
  let lo = 0;
  let hi = pts.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if ((pts[mid]?.t ?? 0) <= t) lo = mid;
    else hi = mid;
  }
  const a = pts[lo] ?? first;
  const b = pts[hi] ?? last;
  const r = b.t === a.t ? 0 : (t - a.t) / (b.t - a.t);
  return { t, x: a.x + r * (b.x - a.x), y: a.y + r * (b.y - a.y), vx: a.vx + r * (b.vx - a.vx), vy: a.vy + r * (b.vy - a.vy) };
}

/* ------------------------------------------------------------------ */
/* Incline with friction (InclineLab)                                  */
/* ------------------------------------------------------------------ */

export interface InclineInput {
  angleDeg: number;
  /** mass (kg) */
  m: number;
  muS: number;
  muK: number;
  /** applied force along the incline (N), positive = up the slope */
  F: number;
  g?: number;
}

export interface InclineResult {
  /** weight mg (N) */
  W: number;
  /** weight component down the slope, mg sin θ (N) */
  Wpar: number;
  /** weight component into the surface, mg cos θ (N) */
  Wperp: number;
  /** normal force (N) */
  N: number;
  /** friction along the slope (N), positive = up the slope */
  friction: number;
  /** maximum static friction μs N (N) */
  fsMax: number;
  state: "rest" | "slides down" | "slides up";
  /** acceleration along the slope (m/s²), positive = up the slope */
  a: number;
  /** critical angle where a block with F = 0 starts to slip: tan θc = μs (degrees) */
  criticalDeg: number;
}

/** Forces and motion of a block released from rest on an incline. */
export function incline({ angleDeg: th, m, muS, muK, F, g = G }: InclineInput): InclineResult {
  const s = Math.sin(rad(th));
  const c = Math.cos(rad(th));
  const W = m * g;
  const Wpar = W * s;
  const Wperp = W * c;
  const N = Wperp;
  const fsMax = muS * N;
  const drive = F - Wpar; // net along-slope force without friction (+ = up)
  const criticalDeg = (Math.atan(muS) * 180) / Math.PI;
  if (Math.abs(drive) <= fsMax + 1e-12) {
    return { W, Wpar, Wperp, N, friction: -drive, fsMax, state: "rest", a: 0, criticalDeg };
  }
  const dir = Math.sign(drive);
  const friction = -dir * muK * N;
  return { W, Wpar, Wperp, N, friction, fsMax, state: dir > 0 ? "slides up" : "slides down", a: (drive + friction) / m, criticalDeg };
}

/* ------------------------------------------------------------------ */
/* Circular motion (CircularMotion)                                    */
/* ------------------------------------------------------------------ */

/** Uniform circular motion: centripetal acceleration, period and angular speed. */
export function uniformCircle(r: number, v: number) {
  return { ac: (v * v) / r, period: (2 * Math.PI * r) / v, omega: v / r };
}

/**
 * Banked curve of radius r and bank angle θ with static friction μs: the range of speeds
 * at which a car holds its line, and the design speed needing no friction (v² = r g tan θ).
 * vMax is Infinity when cos θ ≤ μs sin θ (friction can hold any speed).
 */
export function bankedCurve(r: number, bankDeg: number, muS: number, g = G) {
  const s = Math.sin(rad(bankDeg));
  const c = Math.cos(rad(bankDeg));
  const design = Math.sqrt(r * g * Math.tan(rad(bankDeg)));
  const minNum = s - muS * c;
  const vMin = minNum <= 0 ? 0 : Math.sqrt((r * g * minNum) / (c + muS * s));
  const maxDen = c - muS * s;
  const vMax = maxDen <= 0 ? Infinity : Math.sqrt((r * g * (s + muS * c)) / maxDen);
  return { vMin, vMax, design };
}

/**
 * Forces on a car of mass m going at speed v round a banked curve (radius r, bank θ):
 * the normal force and the friction needed, f > 0 pointing down the bank (toward the centre).
 * N = m(g cos θ + v²/r sin θ), f = m(v²/r cos θ − g sin θ). It holds if |f| ≤ μs N.
 */
export function bankedForces(r: number, bankDeg: number, v: number, m: number, muS: number, g = G) {
  const s = Math.sin(rad(bankDeg));
  const c = Math.cos(rad(bankDeg));
  const ac = (v * v) / r;
  const N = m * (g * c + ac * s);
  const f = m * (ac * c - g * s);
  return { N, f, ac, holds: Math.abs(f) <= muS * N + 1e-9 };
}

/**
 * Vertical loop of radius r: given the speed at the top, the speed at the bottom (energy
 * conservation, v_b² = v_t² + 4 g r) and the normal forces N_top = m(v_t²/r − g),
 * N_bottom = m(v_b²/r + g). The minimum speed at the top is √(g r).
 */
export function loop(r: number, vTop: number, m: number, g = G) {
  const vBottom = Math.sqrt(vTop * vTop + 4 * g * r);
  return {
    vBottom,
    vMinTop: Math.sqrt(g * r),
    Ntop: m * ((vTop * vTop) / r - g),
    Nbottom: m * ((vBottom * vBottom) / r + g),
  };
}

/* ------------------------------------------------------------------ */
/* Falling with drag (DragFall)                                        */
/* ------------------------------------------------------------------ */

/** Linear drag F = b v: terminal speed mg/b and time constant m/b. */
export function linearDrag(m: number, b: number, g = G) {
  const vT = (m * g) / b;
  const tau = m / b;
  return { vT, tau, v: (t: number) => vT * (1 - Math.exp(-t / tau)) };
}

/** Quadratic drag F = c v²: terminal speed √(mg/c), time scale v_T/g, v = v_T tanh(g t / v_T). */
export function quadraticDrag(m: number, c: number, g = G) {
  const vT = Math.sqrt((m * g) / c);
  const tau = vT / g;
  return { vT, tau, v: (t: number) => vT * Math.tanh((g * t) / vT) };
}

/** Downward speed of a body dropped from rest, m v' = m g − F_drag(v), integrated with RK4. */
export function fallRK4(drag: (v: number) => number, m: number, T: number, steps = 400, g = G): [number, number][] {
  const f: Deriv = (_t, y) => [g - drag(y[0] ?? 0) / m];
  const h = T / steps;
  let y: State = [0];
  const pts: [number, number][] = [[0, 0]];
  for (let i = 1; i <= steps; i++) {
    y = rk4Step(f, (i - 1) * h, y, h);
    pts.push([i * h, y[0] ?? 0]);
  }
  return pts;
}
