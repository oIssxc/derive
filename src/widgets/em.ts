/**
 * Electricity and magnetism: point-charge fields and potentials, field-line tracing (RK4),
 * marching-squares contours, continuous charge distributions (rod, ring, disk), the
 * parallel-plate capacitor, and charged-particle motion in E and B fields (Boris pusher).
 * Pure functions, SI units unless a name says otherwise.
 */

export const K = 8.99e9; // Coulomb constant, N·m²/C²
export const EPS0 = 8.854e-12; // vacuum permittivity, F/m
export const E_CHARGE = 1.602e-19; // C
export const M_ELECTRON = 9.109e-31; // kg
export const M_PROTON = 1.673e-27; // kg

export type Vec2 = [number, number];

/* ------------------------------------------------------------------ point charges */

/** A point charge: position in cm, charge in nC. */
export interface Charge {
  x: number;
  y: number;
  q: number;
}

const CM = 0.01;
const NC = 1e-9;

/** Electric field (N/C) at (x, y) in cm from charges in nC. Returns [0, 0] exactly at a charge. */
export function fieldAt(charges: readonly Charge[], x: number, y: number): Vec2 {
  let ex = 0;
  let ey = 0;
  for (const c of charges) {
    const dx = (x - c.x) * CM;
    const dy = (y - c.y) * CM;
    const r2 = dx * dx + dy * dy;
    if (r2 === 0) continue;
    const s = (K * c.q * NC) / (r2 * Math.sqrt(r2));
    ex += s * dx;
    ey += s * dy;
  }
  return [ex, ey];
}

/** Electric potential (V) at (x, y) in cm, zero at infinity. */
export function potentialAt(charges: readonly Charge[], x: number, y: number): number {
  let v = 0;
  for (const c of charges) {
    const r = Math.hypot(x - c.x, y - c.y) * CM;
    if (r === 0) return c.q > 0 ? Infinity : -Infinity;
    v += (K * c.q * NC) / r;
  }
  return v;
}

export interface TraceOptions {
  /** Arc-length step, cm. */
  h?: number;
  maxSteps?: number;
  /** Stop when the line leaves |x|, |y| ≤ bound (cm). */
  bound?: number;
  /** Stop when within this distance (cm) of a charge (other than at the start). */
  stopRadius?: number;
}

export interface TracedLine {
  points: Vec2[];
  /** Index of the charge where the line ends, or -1 if it left the view or stalled. */
  endsAt: number;
}

/**
 * Trace a field line from `start` by RK4 on the unit field direction (arc-length parametrization).
 * `sign` = +1 follows E, -1 runs against it.
 */
export function traceFieldLine(charges: readonly Charge[], start: Vec2, sign: 1 | -1, opts: TraceOptions = {}): TracedLine {
  const h = opts.h ?? 0.08;
  const maxSteps = opts.maxSteps ?? 800;
  const bound = opts.bound ?? 12;
  const stopR = opts.stopRadius ?? 0.2;
  const dir = (p: Vec2): Vec2 | null => {
    const [ex, ey] = fieldAt(charges, p[0], p[1]);
    const m = Math.hypot(ex, ey);
    if (!(m > 1e-9) || !Number.isFinite(m)) return null;
    return [(sign * ex) / m, (sign * ey) / m];
  };
  const pts: Vec2[] = [start];
  let p = start;
  for (let i = 0; i < maxSteps; i++) {
    const k1 = dir(p);
    if (!k1) return { points: pts, endsAt: -1 };
    const k2 = dir([p[0] + (h / 2) * k1[0], p[1] + (h / 2) * k1[1]]);
    if (!k2) return { points: pts, endsAt: -1 };
    const k3 = dir([p[0] + (h / 2) * k2[0], p[1] + (h / 2) * k2[1]]);
    if (!k3) return { points: pts, endsAt: -1 };
    const k4 = dir([p[0] + h * k3[0], p[1] + h * k3[1]]);
    if (!k4) return { points: pts, endsAt: -1 };
    p = [p[0] + (h / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]), p[1] + (h / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1])];
    pts.push(p);
    if (Math.abs(p[0]) > bound || Math.abs(p[1]) > bound) return { points: pts, endsAt: -1 };
    for (let j = 0; j < charges.length; j++) {
      const c = charges[j]!;
      if (Math.hypot(p[0] - c.x, p[1] - c.y) < stopR) {
        pts.push([c.x, c.y]);
        return { points: pts, endsAt: j };
      }
    }
  }
  return { points: pts, endsAt: -1 };
}

export interface FieldLineOptions extends TraceOptions {
  /** Lines per nC of |q|. */
  perNc?: number;
  /** Radius (cm) of the start circle around each charge. */
  seedRadius?: number;
}

/**
 * Field lines, each oriented along E. Lines start on every positive charge (count ∝ q).
 * Negative charges also seed lines (count ∝ |q|) traced backwards; only those that escape
 * (do not end on a positive charge, which already drew them) are kept.
 */
export function fieldLines(charges: readonly Charge[], opts: FieldLineOptions = {}): Vec2[][] {
  const perNc = opts.perNc ?? 6;
  const r0 = opts.seedRadius ?? 0.25;
  const out: Vec2[][] = [];
  charges.forEach((c, idx) => {
    if (c.q === 0) return;
    const n = Math.max(1, Math.round(Math.abs(c.q) * perNc));
    for (let i = 0; i < n; i++) {
      const a = (2 * Math.PI * (i + 0.5)) / n;
      const start: Vec2 = [c.x + r0 * Math.cos(a), c.y + r0 * Math.sin(a)];
      if (c.q > 0) {
        const t = traceFieldLine(charges, start, 1, opts);
        if (t.endsAt === idx) continue;
        out.push([[c.x, c.y], ...t.points]);
      } else {
        const t = traceFieldLine(charges, start, -1, opts);
        if (t.endsAt >= 0 && charges[t.endsAt]!.q > 0) continue;
        out.push([...t.points].reverse().concat([[c.x, c.y]]));
      }
    }
  });
  return out;
}

/* ------------------------------------------------------------------ marching squares */

export type Segment = [Vec2, Vec2];

/**
 * Contour f = level on a grid over [x0,x1]×[y0,y1] with nx×ny cells (marching squares, linear
 * interpolation, saddles resolved by the cell-centre average). Cells with non-finite corners are skipped.
 */
export function contourSegments(
  f: (x: number, y: number) => number,
  [x0, x1]: Vec2,
  [y0, y1]: Vec2,
  nx: number,
  ny: number,
  level: number,
): Segment[] {
  const dx = (x1 - x0) / nx;
  const dy = (y1 - y0) / ny;
  const g: number[][] = [];
  for (let j = 0; j <= ny; j++) {
    const row: number[] = [];
    for (let i = 0; i <= nx; i++) row.push(f(x0 + i * dx, y0 + j * dy));
    g.push(row);
  }
  return contourGrid(g, x0, y0, dx, dy, level);
}

/** Marching squares on precomputed grid values g[j][i] = f(x0 + i dx, y0 + j dy). */
export function contourGrid(g: number[][], x0: number, y0: number, dx: number, dy: number, level: number): Segment[] {
  const segs: Segment[] = [];
  const ny = g.length - 1;
  for (let j = 0; j < ny; j++) {
    const r0 = g[j]!;
    const r1 = g[j + 1]!;
    const nx = r0.length - 1;
    for (let i = 0; i < nx; i++) {
      const a = r0[i]!; // (i, j)
      const b = r0[i + 1]!; // (i+1, j)
      const c = r1[i + 1]!; // (i+1, j+1)
      const d = r1[i]!; // (i, j+1)
      if (!Number.isFinite(a) || !Number.isFinite(b) || !Number.isFinite(c) || !Number.isFinite(d)) continue;
      const idx = (a > level ? 1 : 0) | (b > level ? 2 : 0) | (c > level ? 4 : 0) | (d > level ? 8 : 0);
      if (idx === 0 || idx === 15) continue;
      const X = x0 + i * dx;
      const Y = y0 + j * dy;
      const t = (u: number, v: number) => (level - u) / (v - u);
      const eB: Vec2 = [X + t(a, b) * dx, Y]; // bottom edge a-b
      const eR: Vec2 = [X + dx, Y + t(b, c) * dy]; // right edge b-c
      const eT: Vec2 = [X + t(d, c) * dx, Y + dy]; // top edge d-c
      const eL: Vec2 = [X, Y + t(a, d) * dy]; // left edge a-d
      const centreAbove = (a + b + c + d) / 4 > level;
      switch (idx) {
        case 1:
        case 14:
          segs.push([eL, eB]);
          break;
        case 2:
        case 13:
          segs.push([eB, eR]);
          break;
        case 3:
        case 12:
          segs.push([eL, eR]);
          break;
        case 4:
        case 11:
          segs.push([eR, eT]);
          break;
        case 6:
        case 9:
          segs.push([eB, eT]);
          break;
        case 7:
        case 8:
          segs.push([eL, eT]);
          break;
        case 5: // a and c above
          if (centreAbove) segs.push([eL, eT], [eB, eR]);
          else segs.push([eL, eB], [eR, eT]);
          break;
        case 10: // b and d above
          if (centreAbove) segs.push([eL, eB], [eR, eT]);
          else segs.push([eL, eT], [eB, eR]);
          break;
      }
    }
  }
  return segs;
}

/* ------------------------------------------------------------------ continuous distributions */

/** Composite Simpson's rule on [a, b] with n (even) subintervals. */
export function simpson(f: (x: number) => number, a: number, b: number, n = 200): number {
  const m = n % 2 === 0 ? n : n + 1;
  const h = (b - a) / m;
  let s = f(a) + f(b);
  for (let i = 1; i < m; i++) s += (i % 2 ? 4 : 2) * f(a + i * h);
  return (s * h) / 3;
}

/** Point charge Q (C) at distance x (m): E = kQ/x². */
export const pointField = (Q: number, x: number) => (K * Q) / (x * x);

/** Rod of length L, charge Q, on its perpendicular bisector at distance x: E = kλL / (x√(x² + (L/2)²)). */
export function rodField(Q: number, L: number, x: number): number {
  const lambda = Q / L;
  return (K * lambda * L) / (x * Math.sqrt(x * x + (L / 2) ** 2));
}

/** Ring of radius R, charge Q, on its axis: E = kQx / (x² + R²)^{3/2}. */
export const ringField = (Q: number, R: number, x: number) => (K * Q * x) / (x * x + R * R) ** 1.5;

/** Uniform disk of radius R, charge Q, on its axis (x > 0): E = 2πkσ(1 − x/√(x² + R²)). */
export function diskField(Q: number, R: number, x: number): number {
  const sigma = Q / (Math.PI * R * R);
  return 2 * Math.PI * K * sigma * (1 - x / Math.sqrt(x * x + R * R));
}

/** Near-field limits: infinite line 2kλ/x, ring kQx/R³ (linear near the centre), infinite plane 2πkσ = σ/2ε0. */
export const infiniteLineField = (lambda: number, x: number) => (2 * K * lambda) / x;
export const infinitePlaneField = (sigma: number) => 2 * Math.PI * K * sigma;
export const ringNearField = (Q: number, R: number, x: number) => (K * Q * x) / R ** 3;

/** Rod by Simpson integration of dE over the rod: returns [E_x (along the bisector), E_y (should cancel)]. */
export function rodFieldNumeric(Q: number, L: number, x: number, n = 400): Vec2 {
  const lambda = Q / L;
  const ex = simpson((y) => (K * lambda * x) / (x * x + y * y) ** 1.5, -L / 2, L / 2, n);
  const ey = simpson((y) => (K * lambda * -y) / (x * x + y * y) ** 1.5, -L / 2, L / 2, n);
  return [ex, ey];
}

/** Ring by Simpson integration over the angle φ: returns [E_x (axial), E_perp (should cancel)]. */
export function ringFieldNumeric(Q: number, R: number, x: number, n = 400): Vec2 {
  const dq = Q / (2 * Math.PI);
  const r3 = (x * x + R * R) ** 1.5;
  const ex = simpson(() => (K * dq * x) / r3, 0, 2 * Math.PI, n);
  const ey = simpson((p) => (K * dq * -R * Math.cos(p)) / r3, 0, 2 * Math.PI, n);
  return [ex, ey];
}

/** Disk by Simpson integration over concentric rings of radius s (dq = σ·2πs ds). */
export function diskFieldNumeric(Q: number, R: number, x: number, n = 400): number {
  const sigma = Q / (Math.PI * R * R);
  return simpson((s) => (K * sigma * 2 * Math.PI * s * x) / (x * x + s * s) ** 1.5, 0, R, n);
}

/**
 * Field dE (N/C) at the axis point (x, 0, 0) from a charge element dq at (0, y, z): k dq/r² along r̂.
 * Returns [dEx, dEy, dEz].
 */
export function elementField(dq: number, x: number, y: number, z: number): [number, number, number] {
  const rx = x;
  const ry = -y;
  const rz = -z;
  const r = Math.hypot(rx, ry, rz);
  const s = (K * dq) / (r * r * r);
  return [s * rx, s * ry, s * rz];
}

/* ------------------------------------------------------------------ capacitor */

export interface PlateParams {
  /** Plate area, m². */
  A: number;
  /** Separation, m. */
  d: number;
  /** Dielectric constant of the slab filling the gap. */
  kappa: number;
}

export interface CapState {
  C: number;
  Q: number;
  V: number;
  /** Field in the gap, V/m. */
  E: number;
  /** Stored energy, J. */
  U: number;
  /** Free surface charge density on the plates, C/m². */
  sigma: number;
}

export const capacitance = ({ A, d, kappa }: PlateParams) => (kappa * EPS0 * A) / d;

/** State at a given voltage. */
export function capAtV(p: PlateParams, V: number): CapState {
  const C = capacitance(p);
  const Q = C * V;
  return { C, Q, V, E: V / p.d, U: 0.5 * C * V * V, sigma: Q / p.A };
}

/** State at a given charge (battery disconnected). */
export function capAtQ(p: PlateParams, Q: number): CapState {
  return capAtV(p, Q / capacitance(p));
}

/* ------------------------------------------------------------------ charged particles */

export interface Cyclotron {
  r: number;
  T: number;
  omega: number;
  /** +1 counterclockwise, -1 clockwise (B into the page). */
  sense: 1 | -1;
}

/** Circular motion in a uniform B into the page: r = mv/(|q|B), T = 2πm/(|q|B). */
export function cyclotron(q: number, m: number, v: number, B: number): Cyclotron {
  const omega = (Math.abs(q) * B) / m;
  return { r: (m * v) / (Math.abs(q) * B), T: (2 * Math.PI) / omega, omega, sense: q > 0 ? 1 : -1 };
}

/** Velocity-selector speed: qE balances qvB when v = E/B. */
export const selectorSpeed = (E: number, B: number) => E / B;

export interface FieldsAt {
  Ex: number;
  Ey: number;
  /** z component of B (out of the page positive; into the page negative). */
  Bz: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

/** One Boris step (2D, B along z). Exactly preserves speed in a pure magnetic field. */
export function borisStep(p: Particle, qm: number, f: FieldsAt, dt: number): Particle {
  const h = (qm * dt) / 2;
  const vmx = p.vx + h * f.Ex;
  const vmy = p.vy + h * f.Ey;
  const t = h * f.Bz;
  const s = (2 * t) / (1 + t * t);
  const vpx = vmx + vmy * t;
  const vpy = vmy - vmx * t;
  const vplx = vmx + vpy * s;
  const vply = vmy - vpx * s;
  const vx = vplx + h * f.Ex;
  const vy = vply + h * f.Ey;
  return { x: p.x + vx * dt, y: p.y + vy * dt, vx, vy };
}

/** Integrate with the Boris pusher; stops early when `stop` returns true (the stopping point is included). */
export function pushParticle(
  p0: Particle,
  qm: number,
  fields: (x: number, y: number) => FieldsAt,
  dt: number,
  steps: number,
  stop?: (p: Particle) => boolean,
): Particle[] {
  const out: Particle[] = [p0];
  let p = p0;
  for (let i = 0; i < steps; i++) {
    p = borisStep(p, qm, fields(p.x, p.y), dt);
    out.push(p);
    if (stop?.(p)) break;
  }
  return out;
}

/* ------------------------------------------------------------------ formatting */

const PREFIXES: [number, string][] = [
  [1e9, "G"],
  [1e6, "M"],
  [1e3, "k"],
  [1, ""],
  [1e-3, "m"],
  [1e-6, "µ"],
  [1e-9, "n"],
  [1e-12, "p"],
  [1e-15, "f"],
];

/** Format with an SI prefix, e.g. fmtSI(8.85e-11, "F") = "88.5 pF". */
export function fmtSI(v: number, unit: string, digits = 3): string {
  if (!Number.isFinite(v)) return `∞ ${unit}`;
  if (v === 0) return `0 ${unit}`;
  const a = Math.abs(v);
  const [f, p] = PREFIXES.find(([f]) => a >= f * 0.9995) ?? PREFIXES[PREFIXES.length - 1]!;
  return `${(v / f).toPrecision(digits)} ${p}${unit}`;
}
