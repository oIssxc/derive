/** ODE numerics shared by the SlopeField and PhasePlane widgets (pure, unit-tested). */

export type Rhs = (t: number, y: number) => number;

/** Euler's method: returns the n + 1 points (t_k, y_k). */
export function euler(f: Rhs, t0: number, y0: number, h: number, n: number): [number, number][] {
  const pts: [number, number][] = [[t0, y0]];
  let t = t0;
  let y = y0;
  for (let k = 0; k < n; k++) {
    y += h * f(t, y);
    t += h;
    pts.push([t, y]);
  }
  return pts;
}

/** Classical RK4 from t0 to t1 (either direction) with `steps` steps; stops early if y leaves [-lim, lim]. */
export function rk4(f: Rhs, t0: number, y0: number, t1: number, steps = 400, lim = 1e6): [number, number][] {
  const h = (t1 - t0) / steps;
  const pts: [number, number][] = [[t0, y0]];
  let t = t0;
  let y = y0;
  for (let k = 0; k < steps; k++) {
    const k1 = f(t, y);
    const k2 = f(t + h / 2, y + (h / 2) * k1);
    const k3 = f(t + h / 2, y + (h / 2) * k2);
    const k4 = f(t + h, y + h * k3);
    y += (h / 6) * (k1 + 2 * k2 + 2 * k3 + k4);
    t += h;
    if (!Number.isFinite(y) || Math.abs(y) > lim) break;
    pts.push([t, y]);
  }
  return pts;
}

export type Rhs2 = (x: number, y: number) => [number, number];

/** RK4 for a planar autonomous system x' = F(x, y)[0], y' = F(x, y)[1]. */
export function rk4System(F: Rhs2, x0: number, y0: number, T: number, steps = 2000): [number, number][] {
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
    if (!Number.isFinite(x) || !Number.isFinite(y)) break;
    pts.push([x, y]);
  }
  return pts;
}

/** Lotka–Volterra: prey x' = a x − b x y, predator y' = −c y + d x y. */
export function lotkaVolterra(a: number, b: number, c: number, d: number): Rhs2 {
  return (x, y) => [a * x - b * x * y, -c * y + d * x * y];
}

/** The conserved quantity of Lotka–Volterra: V = d x − c ln x + b y − a ln y. */
export function lvInvariant(a: number, b: number, c: number, d: number, x: number, y: number): number {
  return d * x - c * Math.log(x) + b * y - a * Math.log(y);
}
