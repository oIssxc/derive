/**
 * Mechanics numerics for the EnergyLandscape, CollisionLab, RollingRace and OrbitLab widgets
 * (pure, no React, unit-tested in tests/unit/dynamics.test.ts).
 */

// ---------------------------------------------------------------------------
// Root finding
// ---------------------------------------------------------------------------

/** Bisection on [a, b], assuming f(a) and f(b) have opposite signs (or one is zero). */
export function bisect(f: (x: number) => number, a: number, b: number, tol = 1e-12, maxIter = 200): number {
  let lo = a;
  let hi = b;
  let flo = f(lo);
  if (flo === 0) return lo;
  if (f(hi) === 0) return hi;
  for (let i = 0; i < maxIter && hi - lo > tol; i++) {
    const mid = (lo + hi) / 2;
    const fm = f(mid);
    if (fm === 0) return mid;
    if (Math.sign(fm) === Math.sign(flo)) {
      lo = mid;
      flo = fm;
    } else hi = mid;
  }
  return (lo + hi) / 2;
}

/** All roots of f on [a, b] found by sampling n subintervals for sign changes, then bisecting. */
export function rootsIn(f: (x: number) => number, a: number, b: number, n = 2000): number[] {
  const out: number[] = [];
  let x0 = a;
  let f0 = f(x0);
  for (let i = 1; i <= n; i++) {
    const x1 = a + ((b - a) * i) / n;
    const f1 = f(x1);
    if (f0 === 0) out.push(x0);
    else if (f0 * f1 < 0) out.push(bisect(f, x0, x1));
    x0 = x1;
    f0 = f1;
  }
  if (f0 === 0) out.push(x0);
  return out;
}

// ---------------------------------------------------------------------------
// 1. Energy landscapes
// ---------------------------------------------------------------------------

export type LandscapePreset = "spring" | "hill" | "molecule" | "gravity";

export interface Landscape {
  label: string;
  /** Potential energy and its first two derivatives. */
  U: (x: number) => number;
  dU: (x: number) => number;
  d2U: (x: number) => number;
  /** Domain of motion; the ends are hard walls (elastic bounce). */
  xMin: number;
  xMax: number;
  /** Vertical range of the plot, and the range the energy line may be dragged in. */
  uMin: number;
  uMax: number;
  /** Starting total energy. */
  E0: number;
  mass: number;
  xLabel: string;
  xUnit: string;
  eUnit: string;
  tex: string;
  /** What the left wall represents, if anything physical. */
  leftWall?: string;
}

const pow = Math.pow;

export const LANDSCAPES: Record<LandscapePreset, Landscape> = {
  spring: {
    label: "Spring",
    U: (x) => 0.5 * x * x,
    dU: (x) => x,
    d2U: () => 1,
    xMin: -3,
    xMax: 3,
    uMin: -0.4,
    uMax: 4.4,
    E0: 2,
    mass: 1,
    xLabel: "x",
    xUnit: "m",
    eUnit: "J",
    tex: "U(x) = \\tfrac12 k x^2,\\ k = 1\\ \\text{N/m}",
  },
  hill: {
    label: "Roller-coaster hill",
    U: (x) => 0.1 * x ** 4 - x * x + 0.3 * x + 3,
    dU: (x) => 0.4 * x ** 3 - 2 * x + 0.3,
    d2U: (x) => 1.2 * x * x - 2,
    xMin: -3.6,
    xMax: 3.4,
    uMin: -0.6,
    uMax: 6,
    E0: 2,
    mass: 1,
    xLabel: "x",
    xUnit: "m",
    eUnit: "J",
    tex: "U(x) = 0.1x^4 - x^2 + 0.3x + 3",
  },
  molecule: {
    label: "Molecule (Lennard-Jones)",
    U: (r) => 4 * (pow(r, -12) - pow(r, -6)),
    dU: (r) => 4 * (-12 * pow(r, -13) + 6 * pow(r, -7)),
    d2U: (r) => 4 * (156 * pow(r, -14) - 42 * pow(r, -8)),
    xMin: 0.95,
    xMax: 3.5,
    uMin: -1.3,
    uMax: 1.5,
    E0: -0.6,
    mass: 1,
    xLabel: "r",
    xUnit: "σ",
    eUnit: "ε",
    tex: "U(r) = 4\\varepsilon\\left[(\\sigma/r)^{12} - (\\sigma/r)^{6}\\right]",
  },
  gravity: {
    label: "Gravity",
    U: (r) => -1 / r,
    dU: (r) => 1 / (r * r),
    d2U: (r) => -2 / (r * r * r),
    xMin: 1,
    xMax: 8,
    uMin: -1.1,
    uMax: 0.25,
    E0: -0.3,
    mass: 1,
    xLabel: "r",
    xUnit: "R",
    eUnit: "GMm/R",
    tex: "U(r) = -\\dfrac{GMm}{r},\\ r \\ge R",
    leftWall: "planet surface",
  },
};

export interface AllowedInterval {
  from: number;
  to: number;
  /** True when that end is a turning point U = E (false when it is the domain edge). */
  leftTurn: boolean;
  rightTurn: boolean;
}

/** Regions of [a, b] where E >= U(x), with their ends refined to the turning points U(x) = E. */
export function allowedIntervals(U: (x: number) => number, E: number, a: number, b: number, n = 2000): AllowedInterval[] {
  const g = (x: number) => E - U(x);
  const out: AllowedInterval[] = [];
  let start: number | null = g(a) >= 0 ? a : null;
  let startTurn = false;
  let xPrev = a;
  let gPrev = g(a);
  for (let i = 1; i <= n; i++) {
    const x = a + ((b - a) * i) / n;
    const gx = g(x);
    if (start === null && gx >= 0 && gPrev < 0) {
      start = bisect(g, xPrev, x);
      startTurn = true;
    } else if (start !== null && gx < 0 && gPrev >= 0) {
      out.push({ from: start, to: bisect(g, xPrev, x), leftTurn: startTurn, rightTurn: true });
      start = null;
    }
    xPrev = x;
    gPrev = gx;
  }
  if (start !== null) out.push({ from: start, to: b, leftTurn: startTurn, rightTurn: false });
  return out;
}

/** Turning points: the ends of the allowed regions where U(x) = E. */
export function turningPoints(ivs: AllowedInterval[]): number[] {
  const out: number[] = [];
  for (const iv of ivs) {
    if (iv.leftTurn) out.push(iv.from);
    if (iv.rightTurn) out.push(iv.to);
  }
  return out;
}

export interface Equilibrium {
  x: number;
  U: number;
  stable: boolean;
}

/** Equilibria U'(x) = 0, stable where U'' > 0 (a well) and unstable where U'' < 0 (a hilltop). */
export function equilibria(L: Landscape): Equilibrium[] {
  return rootsIn(L.dU, L.xMin, L.xMax).map((x) => ({ x, U: L.U(x), stable: L.d2U(x) > 0 }));
}

export interface Particle {
  x: number;
  v: number;
}

/**
 * One velocity-Verlet step under F = -U'(x), with elastic walls at xMin and xMax.
 * Velocity Verlet is symplectic, so total energy stays bounded instead of drifting.
 */
export function verletStep(L: Landscape, p: Particle, dt: number): Particle {
  const a0 = -L.dU(p.x) / L.mass;
  let x = p.x + p.v * dt + 0.5 * a0 * dt * dt;
  let v = p.v + 0.5 * a0 * dt;
  if (x < L.xMin) {
    x = 2 * L.xMin - x;
    v = -v;
  } else if (x > L.xMax) {
    x = 2 * L.xMax - x;
    v = -v;
  }
  const a1 = -L.dU(x) / L.mass;
  v += 0.5 * a1 * dt;
  return { x, v };
}

export function totalEnergy(L: Landscape, p: Particle): number {
  return 0.5 * L.mass * p.v * p.v + L.U(p.x);
}

/**
 * Where to release the ball (from rest) for total energy E: the left turning point of the
 * allowed region that contains `near` (or the first region). Returns null if nothing is allowed.
 */
export function releasePoint(L: Landscape, E: number, near: number): number | null {
  const ivs = allowedIntervals(L.U, E, L.xMin, L.xMax);
  if (ivs.length === 0) return null;
  const iv = ivs.find((i) => near >= i.from && near <= i.to) ?? ivs.find((i) => i.leftTurn || i.rightTurn) ?? ivs[0];
  if (!iv) return null;
  if (iv.leftTurn) return iv.from;
  if (iv.rightTurn) return iv.to;
  return (iv.from + iv.to) / 2;
}

// ---------------------------------------------------------------------------
// 2. One-dimensional collisions
// ---------------------------------------------------------------------------

export interface CollisionResult {
  v1: number;
  v2: number;
  vcm: number;
  pBefore: number;
  pAfter: number;
  keBefore: number;
  keAfter: number;
  keLost: number;
}

/**
 * Final velocities from momentum conservation m1u1 + m2u2 = m1v1 + m2v2 and the restitution
 * law v2 - v1 = -e (u2 - u1).
 */
export function collide(m1: number, m2: number, u1: number, u2: number, e: number): CollisionResult {
  const M = m1 + m2;
  const P = m1 * u1 + m2 * u2;
  const v1 = (P + m2 * e * (u2 - u1)) / M;
  const v2 = (P + m1 * e * (u1 - u2)) / M;
  const keBefore = 0.5 * m1 * u1 * u1 + 0.5 * m2 * u2 * u2;
  const keAfter = 0.5 * m1 * v1 * v1 + 0.5 * m2 * v2 * v2;
  return { v1, v2, vcm: P / M, pBefore: P, pAfter: m1 * v1 + m2 * v2, keBefore, keAfter, keLost: keBefore - keAfter };
}

export interface CollisionSetup {
  m1: number;
  m2: number;
  u1: number;
  u2: number;
  e: number;
  /** Initial positions of the carts' centers (cart 1 on the left) and the cart length. */
  x1: number;
  x2: number;
  width: number;
}

/** Time when the carts touch, or null if they never approach each other. */
export function collisionTime(s: CollisionSetup): number | null {
  const gap = s.x2 - s.x1 - s.width;
  const closing = s.u1 - s.u2;
  if (closing <= 0 || gap < 0) return null;
  return gap / closing;
}

/** Cart centers and center of mass at time t (piecewise-linear motion through one collision). */
export function cartPositions(s: CollisionSetup, t: number): { x1: number; x2: number; xcm: number; collided: boolean } {
  const tc = collisionTime(s);
  let x1: number;
  let x2: number;
  let collided = false;
  if (tc === null || t <= tc) {
    x1 = s.x1 + s.u1 * t;
    x2 = s.x2 + s.u2 * t;
  } else {
    const r = collide(s.m1, s.m2, s.u1, s.u2, s.e);
    x1 = s.x1 + s.u1 * tc + r.v1 * (t - tc);
    x2 = s.x2 + s.u2 * tc + r.v2 * (t - tc);
    collided = true;
  }
  return { x1, x2, xcm: (s.m1 * x1 + s.m2 * x2) / (s.m1 + s.m2), collided };
}

// ---------------------------------------------------------------------------
// 3. Rolling down an incline
// ---------------------------------------------------------------------------

export type RollerShape = "hoop" | "disk" | "sphere" | "shell" | "block";

/** k = I / (m r^2) for each shape; the frictionless block does not rotate (k = 0). */
export const ROLLERS: Record<RollerShape, { label: string; k: number; kTex: string }> = {
  hoop: { label: "Hoop", k: 1, kTex: "1" },
  disk: { label: "Solid disk", k: 1 / 2, kTex: "\\tfrac12" },
  sphere: { label: "Solid sphere", k: 2 / 5, kTex: "\\tfrac25" },
  shell: { label: "Hollow sphere", k: 2 / 3, kTex: "\\tfrac23" },
  block: { label: "Sliding block (no friction)", k: 0, kTex: "0" },
};

export const G_EARTH = 9.81;

/** a = g sin θ / (1 + I/(m r^2)) for rolling without slipping. */
export function rollAccel(k: number, theta: number, g = G_EARTH): number {
  return (g * Math.sin(theta)) / (1 + k);
}

/** Time to roll a distance L from rest. */
export function finishTime(k: number, theta: number, L: number, g = G_EARTH): number {
  return Math.sqrt((2 * L) / rollAccel(k, theta, g));
}

/** Distance along the incline after time t (stops at L). */
export function distanceAt(k: number, theta: number, L: number, t: number, g = G_EARTH): number {
  return Math.min(L, 0.5 * rollAccel(k, theta, g) * t * t);
}

/** Speed after rolling a distance s from rest. */
export function speedAfter(k: number, theta: number, s: number, g = G_EARTH): number {
  return Math.sqrt(2 * rollAccel(k, theta, g) * s);
}

/** Translational ½mv² and rotational ½Iω² = ½ k m v² kinetic energy at speed v. */
export function keSplit(k: number, m: number, v: number): { trans: number; rot: number } {
  return { trans: 0.5 * m * v * v, rot: 0.5 * k * m * v * v };
}

// ---------------------------------------------------------------------------
// 4. Orbits
// ---------------------------------------------------------------------------

export const GM_EARTH = 3.986e14;
export const R_EARTH = 6.37e6;

export const circularSpeed = (r: number, GM = GM_EARTH) => Math.sqrt(GM / r);
export const escapeSpeed = (r: number, GM = GM_EARTH) => Math.sqrt((2 * GM) / r);

export interface OrbitElements {
  /** Specific orbital energy v²/2 - GM/r (J/kg). Negative means bound. */
  energy: number;
  bound: boolean;
  /** Semi-major axis (m), eccentricity, period (s); a and period are NaN/Infinity when unbound. */
  a: number;
  e: number;
  period: number;
  rPeri: number;
  rApo: number;
}

/** Elements of the orbit of a satellite launched horizontally at radius r0 with speed v0. */
export function orbitElements(r0: number, v0: number, GM = GM_EARTH): OrbitElements {
  const energy = 0.5 * v0 * v0 - GM / r0;
  const bound = energy < 0;
  const f2 = (v0 * v0 * r0) / GM; // (v0 / v_circ)^2
  const e = Math.abs(f2 - 1);
  // Horizontal launch: r0 is an apsis; the other is r0 f² / (2 - f²).
  const rOther = bound ? (r0 * f2) / (2 - f2) : Infinity;
  const a = bound ? -GM / (2 * energy) : NaN;
  const period = bound ? 2 * Math.PI * Math.sqrt((a * a * a) / GM) : Infinity;
  return { energy, bound, a, e, period, rPeri: Math.min(r0, rOther), rApo: Math.max(r0, rOther) };
}

export interface OrbitPath {
  t: number[];
  x: number[];
  y: number[];
  /** True when the trajectory ran into the planet surface (and stops there). */
  hit: boolean;
}

type State4 = [number, number, number, number];

function deriv(s: State4, GM: number): State4 {
  const [x, y, vx, vy] = s;
  const r3 = Math.pow(x * x + y * y, 1.5);
  return [vx, vy, (-GM * x) / r3, (-GM * y) / r3];
}

function rk4(s: State4, h: number, GM: number): State4 {
  const add = (a: State4, b: State4, c: number): State4 => [a[0] + c * b[0], a[1] + c * b[1], a[2] + c * b[2], a[3] + c * b[3]];
  const k1 = deriv(s, GM);
  const k2 = deriv(add(s, k1, h / 2), GM);
  const k3 = deriv(add(s, k2, h / 2), GM);
  const k4 = deriv(add(s, k3, h), GM);
  return [
    s[0] + (h / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]),
    s[1] + (h / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]),
    s[2] + (h / 6) * (k1[2] + 2 * k2[2] + 2 * k3[2] + k4[2]),
    s[3] + (h / 6) * (k1[3] + 2 * k2[3] + 2 * k3[3] + k4[3]),
  ];
}

/**
 * Integrate the orbit with RK4, starting at (r0, 0) moving in +y at speed v0. The step is
 * η·sqrt(r³/GM) (a fixed fraction of the local orbital time scale), so the satellite moves at most
 * about 2η radians per step even at perigee. Stops at tEnd, at the surface radius, or beyond rMax.
 */
export function integrateOrbit(
  r0: number,
  v0: number,
  opts: { tEnd: number; rSurface?: number; rMax?: number; eta?: number; GM?: number; maxSteps?: number },
): OrbitPath {
  const GM = opts.GM ?? GM_EARTH;
  const eta = opts.eta ?? 0.004;
  const rS = opts.rSurface ?? 0;
  const rMax = opts.rMax ?? Infinity;
  const maxSteps = opts.maxSteps ?? 200000;
  let s: State4 = [r0, 0, 0, v0];
  let t = 0;
  const path: OrbitPath = { t: [0], x: [r0], y: [0], hit: false };
  for (let i = 0; i < maxSteps && t < opts.tEnd; i++) {
    const r = Math.hypot(s[0], s[1]);
    const h = Math.min(eta * Math.sqrt((r * r * r) / GM), opts.tEnd - t);
    const next = rk4(s, h, GM);
    const rn = Math.hypot(next[0], next[1]);
    if (rn < rS) {
      // Linear interpolation to the surface crossing.
      const f = (r - rS) / (r - rn);
      path.t.push(t + f * h);
      path.x.push(s[0] + f * (next[0] - s[0]));
      path.y.push(s[1] + f * (next[1] - s[1]));
      path.hit = true;
      return path;
    }
    s = next;
    t += h;
    path.t.push(t);
    path.x.push(s[0]);
    path.y.push(s[1]);
    if (rn > rMax) break;
  }
  return path;
}

/** Position on the path at time t (linear interpolation between integration steps). */
export function sampleAt(path: OrbitPath, t: number): [number, number] {
  const T = path.t;
  const n = T.length;
  if (n === 0) return [0, 0];
  if (t <= (T[0] ?? 0)) return [path.x[0] ?? 0, path.y[0] ?? 0];
  if (t >= (T[n - 1] ?? 0)) return [path.x[n - 1] ?? 0, path.y[n - 1] ?? 0];
  let lo = 0;
  let hi = n - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if ((T[mid] ?? 0) <= t) lo = mid;
    else hi = mid;
  }
  const t0 = T[lo] ?? 0;
  const t1 = T[hi] ?? t0;
  const f = t1 > t0 ? (t - t0) / (t1 - t0) : 0;
  const x0 = path.x[lo] ?? 0;
  const y0 = path.y[lo] ?? 0;
  return [x0 + f * ((path.x[hi] ?? x0) - x0), y0 + f * ((path.y[hi] ?? y0) - y0)];
}

/** Shoelace area of a polygon (absolute value). */
export function polygonArea(pts: [number, number][]): number {
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    if (a && b) s += a[0] * b[1] - b[0] * a[1];
  }
  return Math.abs(s) / 2;
}

/**
 * Kepler's second law: wedges from the focus (planet center) swept in n equal time intervals
 * covering [0, tSpan]. Each wedge is [focus, ...arc points].
 */
export function sweptWedges(path: OrbitPath, tSpan: number, n: number, arcPts = 40): [number, number][][] {
  const out: [number, number][][] = [];
  for (let i = 0; i < n; i++) {
    const ta = (i * tSpan) / n;
    const tb = ((i + 1) * tSpan) / n;
    const poly: [number, number][] = [[0, 0]];
    for (let j = 0; j <= arcPts; j++) poly.push(sampleAt(path, ta + ((tb - ta) * j) / arcPts));
    out.push(poly);
  }
  return out;
}
