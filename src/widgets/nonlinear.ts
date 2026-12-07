/** Numerics for the NonlinearPhasePortrait widget (pure, unit-tested). */

export type Field = (x: number, y: number) => [number, number];

export type EqKind =
  | "saddle"
  | "stable node"
  | "unstable node"
  | "stable spiral"
  | "unstable spiral"
  | "center"
  | "degenerate";

export type Equilibrium = { x: number; y: number; kind: EqKind; tr: number; det: number };

/** Classical RK4 for a planar autonomous system. Negative T integrates backward in time.
 *  Stops early when the orbit leaves the box [-lim, lim]^2 or stops being finite. */
export function rk4Orbit(F: Field, x0: number, y0: number, T: number, steps = 2000, lim = 1e3): [number, number][] {
  const h = T / steps;
  const pts: [number, number][] = [[x0, y0]];
  let x = x0;
  let y = y0;
  for (let k = 0; k < steps; k++) {
    const [a1, b1] = F(x, y);
    const [a2, b2] = F(x + (h / 2) * a1, y + (h / 2) * b1);
    const [a3, b3] = F(x + (h / 2) * a2, y + (h / 2) * b2);
    const [a4, b4] = F(x + h * a3, y + h * b3);
    x += (h / 6) * (a1 + 2 * a2 + 2 * a3 + a4);
    y += (h / 6) * (b1 + 2 * b2 + 2 * b3 + b4);
    if (!Number.isFinite(x) || !Number.isFinite(y) || Math.abs(x) > lim || Math.abs(y) > lim) break;
    pts.push([x, y]);
  }
  return pts;
}

/** Central-difference Jacobian [[f_x, f_y], [g_x, g_y]] at (x, y). */
export function jacobian(F: Field, x: number, y: number, h = 1e-5): [[number, number], [number, number]] {
  const [fxp, gxp] = F(x + h, y);
  const [fxm, gxm] = F(x - h, y);
  const [fyp, gyp] = F(x, y + h);
  const [fym, gym] = F(x, y - h);
  return [
    [(fxp - fxm) / (2 * h), (fyp - fym) / (2 * h)],
    [(gxp - gxm) / (2 * h), (gyp - gym) / (2 * h)],
  ];
}

/** Type of the origin for the linear system with this trace and determinant (Poincaré diagram). */
export function classifyTraceDet(tr: number, det: number, eps = 1e-6): EqKind {
  if (det < -eps) return "saddle";
  if (Math.abs(det) <= eps) return "degenerate";
  if (Math.abs(tr) <= eps) return "center";
  const side = tr < 0 ? "stable" : "unstable";
  return tr * tr - 4 * det < 0 ? `${side} spiral` : `${side} node`;
}

/** Newton's method on F = 0 from (x0, y0). Returns the root or null if it fails to converge. */
export function newton2(F: Field, x0: number, y0: number, iters = 40): [number, number] | null {
  let x = x0;
  let y = y0;
  for (let k = 0; k < iters; k++) {
    const [f, g] = F(x, y);
    if (Math.hypot(f, g) < 1e-12) return [x, y];
    const [[a, b], [c, d]] = jacobian(F, x, y);
    const det = a * d - b * c;
    if (Math.abs(det) < 1e-14) return null;
    const dx = (d * f - b * g) / det;
    const dy = (-c * f + a * g) / det;
    x -= dx;
    y -= dy;
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
    if (Math.hypot(dx, dy) < 1e-13) break;
  }
  const [f, g] = F(x, y);
  return Math.hypot(f, g) < 1e-9 ? [x, y] : null;
}

/** All equilibria inside the box, found by Newton from a grid of seeds, de-duplicated and classified. */
export function findEquilibria(
  F: Field,
  xr: [number, number],
  yr: [number, number],
  n = 14,
): Equilibrium[] {
  const out: Equilibrium[] = [];
  const pad = 1e-6;
  for (let i = 0; i <= n; i++)
    for (let j = 0; j <= n; j++) {
      const sx = xr[0] + ((xr[1] - xr[0]) * i) / n;
      const sy = yr[0] + ((yr[1] - yr[0]) * j) / n;
      const r = newton2(F, sx, sy);
      if (!r) continue;
      const [x, y] = r;
      if (x < xr[0] - pad || x > xr[1] + pad || y < yr[0] - pad || y > yr[1] + pad) continue;
      if (out.some((e) => Math.hypot(e.x - x, e.y - y) < 1e-5)) continue;
      const [[a, b], [c, d]] = jacobian(F, x, y);
      const tr = a + d;
      const det = a * d - b * c;
      out.push({ x: Math.abs(x) < 1e-9 ? 0 : x, y: Math.abs(y) < 1e-9 ? 0 : y, kind: classifyTraceDet(tr, det), tr, det });
    }
  return out.sort((p, q) => p.x - q.x || p.y - q.y);
}

/** Short arrows of a normalized direction field on an (nx + 1) × (ny + 1) grid. */
export function directionField(
  F: Field,
  xr: [number, number],
  yr: [number, number],
  nx = 18,
  ny = 14,
): [[number, number], [number, number]][] {
  const out: [[number, number], [number, number]][] = [];
  const sx = (xr[1] - xr[0]) / nx;
  const sy = (yr[1] - yr[0]) / ny;
  for (let i = 0; i <= nx; i++)
    for (let j = 0; j <= ny; j++) {
      const x = xr[0] + i * sx;
      const y = yr[0] + j * sy;
      const [u, v] = F(x, y);
      // normalize in screen units so arrows have equal on-screen length
      const L = Math.hypot(u / sx, v / sy);
      if (!(L > 1e-12)) continue;
      const k = 0.38 / L;
      out.push([
        [x - (k * u) / 2, y - (k * v) / 2],
        [x + (k * u) / 2, y + (k * v) / 2],
      ]);
    }
  return out;
}

export type PresetId = "pendulum" | "damped" | "vanderpol" | "competing" | "predprey";

export type Param = { key: string; label: string; min: number; max: number; step: number; value: number };

export type Preset = {
  label: string;
  params: Param[];
  field: (p: Record<string, number>) => Field;
  tex: (p: Record<string, number>) => string;
  x: [number, number];
  y: [number, number];
  start: [number, number];
  T: number;
  note: string;
};

const f2 = (v: number) => (Math.round(v * 100) / 100).toString();

export const PRESETS: Record<PresetId, Preset> = {
  pendulum: {
    label: "Pendulum",
    params: [{ key: "k", label: "g/L", min: 0.5, max: 3, step: 0.1, value: 1 }],
    field: ({ k = 1 }) => (x, y) => [y, -k * Math.sin(x)],
    tex: ({ k = 1 }) => `\\theta^{\\prime} = \\omega,\\quad \\omega^{\\prime} = -${f2(k)}\\sin\\theta`,
    x: [-7, 7],
    y: [-3.5, 3.5],
    start: [1.5, 0],
    T: 25,
    note: "Centers at θ = 0, ±2π (hanging down) and saddles at θ = ±π (balanced upright). Closed orbits are swings; the wavy curves above and below are full rotations. The separatrix through the saddles splits them.",
  },
  damped: {
    label: "Damped pendulum",
    params: [
      { key: "k", label: "g/L", min: 0.5, max: 3, step: 0.1, value: 1 },
      { key: "b", label: "damping", min: 0.05, max: 2.5, step: 0.05, value: 0.3 },
    ],
    field: ({ k = 1, b = 0.3 }) => (x, y) => [y, -k * Math.sin(x) - b * y],
    tex: ({ k = 1, b = 0.3 }) => `\\theta^{\\prime} = \\omega,\\quad \\omega^{\\prime} = -${f2(k)}\\sin\\theta - ${f2(b)}\\,\\omega`,
    x: [-7, 7],
    y: [-3.5, 3.5],
    start: [-6, 3],
    T: 30,
    note: "Friction turns the centers into stable spirals (nodes once b² > 4g/L). The saddles stay saddles. Start with enough speed and the pendulum goes over the top a few times before it settles into some downward position 2πn.",
  },
  vanderpol: {
    label: "Van der Pol",
    params: [{ key: "mu", label: "μ", min: 0.1, max: 4, step: 0.1, value: 1 }],
    field: ({ mu = 1 }) => (x, y) => [y, mu * (1 - x * x) * y - x],
    tex: ({ mu = 1 }) => `x^{\\prime} = y,\\quad y^{\\prime} = ${f2(mu)}\\left(1 - x^2\\right)y - x`,
    x: [-4, 4],
    y: [-6, 6],
    start: [0.2, 0],
    T: 40,
    note: "The origin is an unstable spiral (node for μ ≥ 2), yet nothing escapes: every orbit, from inside or outside, winds onto one closed loop, the limit cycle, of amplitude about 2. Large μ gives relaxation oscillations: slow drifts and fast jumps.",
  },
  competing: {
    label: "Competing species",
    params: [
      { key: "a", label: "effect of y on x", min: 0.2, max: 2, step: 0.05, value: 0.5 },
      { key: "b", label: "effect of x on y", min: 0.2, max: 2, step: 0.05, value: 0.5 },
    ],
    field: ({ a = 0.5, b = 0.5 }) => (x, y) => [x * (1 - x - a * y), y * (1 - y - b * x)],
    tex: ({ a = 0.5, b = 0.5 }) => `x^{\\prime} = x\\left(1 - x - ${f2(a)}\\,y\\right),\\quad y^{\\prime} = y\\left(1 - y - ${f2(b)}\\,x\\right)`,
    x: [-0.1, 1.6],
    y: [-0.1, 1.6],
    start: [0.1, 1.4],
    T: 40,
    note: "Both interaction coefficients below 1: competition is weak and the coexistence point is a stable node. Both above 1: it becomes a saddle, and its stable manifold separates the basins in which x wins or y wins. Mixed: one species always wins.",
  },
  predprey: {
    label: "Predator–prey, logistic prey",
    params: [
      { key: "K", label: "carrying cap. K", min: 0.6, max: 6, step: 0.1, value: 2 },
      { key: "c", label: "predator death c", min: 0.2, max: 1.5, step: 0.05, value: 0.5 },
    ],
    field: ({ K = 2, c = 0.5 }) => (x, y) => [x * (1 - x / K) - x * y, y * (x - c)],
    tex: ({ K = 2, c = 0.5 }) => `x^{\\prime} = x\\left(1 - \\tfrac{x}{${f2(K)}}\\right) - xy,\\quad y^{\\prime} = y\\,(x - ${f2(c)})`,
    x: [-0.1, 3],
    y: [-0.1, 2],
    start: [2, 0.2],
    T: 60,
    note: "Self-limiting prey destroy the Lotka–Volterra center: the coexistence point (c, 1 − c/K) becomes a stable spiral (or node), so the oscillations damp out. If c > K the predators cannot survive and (K, 0) is stable.",
  },
};

export function defaults(p: Preset): Record<string, number> {
  return Object.fromEntries(p.params.map((q) => [q.key, q.value]));
}
