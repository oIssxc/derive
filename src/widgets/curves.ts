/** Parametric and polar curve numerics for the ParametricTracer, PolarGrapher and ConicExplorer widgets (pure, unit-tested). */
import { approximate } from "./numeric";

export type Vec = [number, number];

export interface ParamCurve {
  label: string;
  x: (t: number) => number;
  y: (t: number) => number;
  dx: (t: number) => number;
  dy: (t: number) => number;
  t0: number;
  t1: number;
  tex: string;
}

/** Lissajous with frequency ratio a:b and phase φ, as on an oscilloscope in X–Y mode. */
export function lissajous(a: number, b: number, phi: number): ParamCurve {
  return {
    label: "Lissajous",
    x: (t) => Math.sin(a * t + phi),
    y: (t) => Math.sin(b * t),
    dx: (t) => a * Math.cos(a * t + phi),
    dy: (t) => b * Math.cos(b * t),
    t0: 0,
    t1: 2 * Math.PI,
    tex: `x = \\sin(${a}t + ${phi.toFixed(2)}),\\ y = \\sin(${b}t)`,
  };
}

export const PARAM_CURVES: Record<"circle" | "ellipse" | "cycloid" | "projectile", ParamCurve> = {
  circle: {
    label: "Circle",
    x: Math.cos,
    y: Math.sin,
    dx: (t) => -Math.sin(t),
    dy: Math.cos,
    t0: 0,
    t1: 2 * Math.PI,
    tex: "x = \\cos t,\\ y = \\sin t",
  },
  ellipse: {
    label: "Ellipse",
    x: (t) => 2 * Math.cos(t),
    y: Math.sin,
    dx: (t) => -2 * Math.sin(t),
    dy: Math.cos,
    t0: 0,
    t1: 2 * Math.PI,
    tex: "x = 2\\cos t,\\ y = \\sin t",
  },
  cycloid: {
    label: "Cycloid",
    x: (t) => t - Math.sin(t),
    y: (t) => 1 - Math.cos(t),
    dx: (t) => 1 - Math.cos(t),
    dy: Math.sin,
    t0: 0,
    t1: 4 * Math.PI,
    tex: "x = t - \\sin t,\\ y = 1 - \\cos t",
  },
  projectile: {
    label: "Projectile",
    x: (t) => 3 * t,
    y: (t) => 4 * t - 0.5 * 9.8 * t * t * 0.25,
    dx: () => 3,
    dy: (t) => 4 - 9.8 * t * 0.25,
    t0: 0,
    t1: 3.27,
    tex: "x = 3t,\\ y = 4t - 1.225t^2",
  },
};

/** Arc length ∫ sqrt(x'^2 + y'^2) dt. */
export function paramArcLength(c: ParamCurve, a = c.t0, b = c.t1, n = 2000): number {
  return approximate((t) => Math.hypot(c.dx(t), c.dy(t)), a, b, n, "simpson");
}

/** Signed area ∫ y x' dt (positive for left-to-right traversal above the axis). */
export function paramArea(c: ParamCurve, a = c.t0, b = c.t1, n = 2000): number {
  return approximate((t) => c.y(t) * c.dx(t), a, b, n, "simpson");
}

export type PolarFn = (theta: number) => number;

/** Area swept by r(θ) from α to β: ½∫ r² dθ. */
export function polarArea(r: PolarFn, a: number, b: number, n = 2000): number {
  return approximate((th) => 0.5 * r(th) ** 2, a, b, n, "simpson");
}

/** Polar arc length ∫ sqrt(r² + r'²) dθ, with r' by central differences. */
export function polarArcLength(r: PolarFn, a: number, b: number, n = 4000): number {
  const h = 1e-6;
  return approximate((th) => Math.hypot(r(th), (r(th + h) - r(th - h)) / (2 * h)), a, b, n, "simpson");
}

/** Conic with focus at the origin: r = e·d / (1 + e cos θ). */
export function conicR(e: number, d: number): PolarFn {
  return (th) => (e * d) / (1 + e * Math.cos(th));
}
