/** Numerics for the ConvolutionSlider widget: causal shapes and the continuous convolution integral. */

export type ConvShape = "rect" | "tri" | "exp";

/** rect: 1 on [0, 1); tri: rises 0 → 1 on [0, 1], falls back to 0 at 2; exp: e^{-a t} u(t). */
export function shape(kind: ConvShape, t: number, a = 1): number {
  if (t < 0) return 0;
  if (kind === "rect") return t < 1 ? 1 : 0;
  if (kind === "tri") return t <= 1 ? t : t < 2 ? 2 - t : 0;
  return Math.exp(-a * t);
}

/** Integrand x(τ) h(t − τ) of the convolution at output time t. */
export function overlapProduct(x: ConvShape, h: ConvShape, t: number, tau: number, a = 1): number {
  return shape(x, tau, a) * shape(h, t - tau, a);
}

/** y(t) = ∫_0^t x(τ) h(t − τ) dτ by the composite Simpson rule (n even). Both signals are causal. */
export function convolveAt(x: ConvShape, h: ConvShape, t: number, a = 1, n = 600): number {
  if (t <= 0) return 0;
  const m = n % 2 === 0 ? n : n + 1;
  const dt = t / m;
  let s = 0;
  for (let k = 0; k <= m; k++) {
    const w = k === 0 || k === m ? 1 : k % 2 === 1 ? 4 : 2;
    s += w * shape(x, k * dt, a) * shape(h, (m - k) * dt, a);
  }
  return (s * dt) / 3;
}

/** Sampled output curve on [t0, t1]. */
export function convolveCurve(x: ConvShape, h: ConvShape, t0: number, t1: number, count: number, a = 1): [number, number][] {
  const pts: [number, number][] = [];
  for (let i = 0; i <= count; i++) {
    const t = t0 + ((t1 - t0) * i) / count;
    pts.push([t, convolveAt(x, h, t, a)]);
  }
  return pts;
}

/** Area under each shape (the output's area is their product). */
export function shapeArea(kind: ConvShape, a = 1): number {
  return kind === "rect" ? 1 : kind === "tri" ? 1 : 1 / a;
}
