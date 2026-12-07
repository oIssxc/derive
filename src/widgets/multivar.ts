/** Pure numerics for the Calc 3 widgets (SurfacePlot, VectorField2D). */

export type Fn2 = (x: number, y: number) => number;
export type Field = (x: number, y: number) => [number, number];

const H = 1e-5;

/** Central-difference partial derivatives of f at (x, y). */
export function partials(f: Fn2, x: number, y: number): [number, number] {
  return [(f(x + H, y) - f(x - H, y)) / (2 * H), (f(x, y + H) - f(x, y - H)) / (2 * H)];
}

/** Tangent plane z = z0 + fx (x - x0) + fy (y - y0) at (x0, y0). */
export function tangentPlane(f: Fn2, x0: number, y0: number) {
  const z0 = f(x0, y0);
  const [fx, fy] = partials(f, x0, y0);
  return { z0, fx, fy, at: (x: number, y: number) => z0 + fx * (x - x0) + fy * (y - y0) };
}

/** Directional derivative of f at (x, y) in the direction of angle theta (radians). */
export function directionalDerivative(f: Fn2, x: number, y: number, theta: number): number {
  const [fx, fy] = partials(f, x, y);
  return fx * Math.cos(theta) + fy * Math.sin(theta);
}

/**
 * Triangle mesh for z = f(x, y) on [-R, R]^2 with n x n cells, as flat position and index arrays
 * (y-up for three.js: vertex = (x, z, -y)). z is clamped to [-zClamp, zClamp].
 */
export function surfaceMesh(f: Fn2, R: number, n: number, zClamp = 10) {
  const positions = new Float32Array((n + 1) * (n + 1) * 3);
  const heights = new Float32Array((n + 1) * (n + 1));
  let k = 0;
  for (let i = 0; i <= n; i++) {
    for (let j = 0; j <= n; j++) {
      const x = -R + (2 * R * j) / n;
      const y = -R + (2 * R * i) / n;
      const z = Math.max(-zClamp, Math.min(zClamp, f(x, y)));
      positions[3 * k] = x;
      positions[3 * k + 1] = z;
      positions[3 * k + 2] = -y;
      heights[k] = z;
      k++;
    }
  }
  const indices: number[] = [];
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const a = i * (n + 1) + j;
      const b = a + 1;
      const c = a + n + 1;
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }
  return { positions, heights, indices };
}

/** Divergence and (scalar, 2D) curl of F = (P, Q) at (x, y). */
export function divCurl(F: Field, x: number, y: number): { div: number; curl: number } {
  const Px = (F(x + H, y)[0] - F(x - H, y)[0]) / (2 * H);
  const Qy = (F(x, y + H)[1] - F(x, y - H)[1]) / (2 * H);
  const Qx = (F(x + H, y)[1] - F(x - H, y)[1]) / (2 * H);
  const Py = (F(x, y + H)[0] - F(x, y - H)[0]) / (2 * H);
  return { div: Px + Qy, curl: Qx - Py };
}

/**
 * Circulation (counterclockwise line integral of F . T ds) and outward flux (F . n ds)
 * around the circle of radius r centered at (cx, cy), by the midpoint rule with m points.
 */
export function circleIntegrals(F: Field, cx: number, cy: number, r: number, m = 720) {
  let circ = 0;
  let flux = 0;
  const dt = (2 * Math.PI) / m;
  for (let k = 0; k < m; k++) {
    const t = (k + 0.5) * dt;
    const c = Math.cos(t);
    const s = Math.sin(t);
    const [P, Q] = F(cx + r * c, cy + r * s);
    circ += (P * -s + Q * c) * r * dt;
    flux += (P * c + Q * s) * r * dt;
  }
  return { circulation: circ, flux };
}

/** Double integral of g over the disk of radius r at (cx, cy) in polar coordinates (midpoint rule). */
export function diskIntegral(g: Fn2, cx: number, cy: number, r: number, nr = 120, nt = 240): number {
  let sum = 0;
  const dr = r / nr;
  const dt = (2 * Math.PI) / nt;
  for (let i = 0; i < nr; i++) {
    const rr = (i + 0.5) * dr;
    for (let j = 0; j < nt; j++) {
      const t = (j + 0.5) * dt;
      sum += g(cx + rr * Math.cos(t), cy + rr * Math.sin(t)) * rr * dr * dt;
    }
  }
  return sum;
}
