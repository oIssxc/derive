/** One-step methods for y' = f(t, y) and error-order measurement (pure, unit-tested). */

export type Rhs = (t: number, y: number) => number;
export type Method = "euler" | "heun" | "rk4";

/** One step of the chosen explicit method. */
export function step(method: Method, f: Rhs, t: number, y: number, h: number): number {
  if (method === "euler") return y + h * f(t, y);
  if (method === "heun") {
    const k1 = f(t, y);
    const k2 = f(t + h, y + h * k1);
    return y + (h / 2) * (k1 + k2);
  }
  const k1 = f(t, y);
  const k2 = f(t + h / 2, y + (h / 2) * k1);
  const k3 = f(t + h / 2, y + (h / 2) * k2);
  const k4 = f(t + h, y + h * k3);
  return y + (h / 6) * (k1 + 2 * k2 + 2 * k3 + k4);
}

/** n steps of size h from (t0, y0): the n + 1 points (t_k, y_k). Stops early if y stops being finite. */
export function solve(method: Method, f: Rhs, t0: number, y0: number, h: number, n: number): [number, number][] {
  const pts: [number, number][] = [[t0, y0]];
  let t = t0;
  let y = y0;
  for (let k = 0; k < n; k++) {
    y = step(method, f, t, y, h);
    t = t0 + (k + 1) * h;
    if (!Number.isFinite(y)) break;
    pts.push([t, y]);
  }
  return pts;
}

/** Absolute error at t0 + n h against the exact solution. */
export function finalError(method: Method, f: Rhs, exact: (t: number) => number, t0: number, y0: number, h: number, n: number): number {
  const pts = solve(method, f, t0, y0, h, n);
  const last = pts[pts.length - 1]!;
  if (pts.length < n + 1) return Infinity;
  return Math.abs(last[1] - exact(last[0]));
}

/** Observed order p = log2(E(h) / E(h/2)). */
export function observedOrder(eh: number, eh2: number): number {
  return Math.log2(eh / eh2);
}
