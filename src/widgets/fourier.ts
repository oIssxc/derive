/**
 * Fourier partial sums for the FourierSeriesBuilder widget.
 * Every wave has period 2π (L = π) and peak 1, in the Boyce–DiPrima convention
 * f ~ a0/2 + Σ an cos(nx) + bn sin(nx).
 */

export type FourierWave = "square" | "sawtooth" | "triangle";

/** Reduce x to the interval [-π, π). */
export function wrap(x: number): number {
  const p = 2 * Math.PI;
  return x - p * Math.floor((x + Math.PI) / p);
}

/** The target function. At a jump it returns the midpoint (what the series converges to). */
export function target(w: FourierWave, x: number): number {
  const u = wrap(x);
  switch (w) {
    case "square":
      if (u === 0 || u === -Math.PI) return 0;
      return u > 0 ? 1 : -1;
    case "sawtooth":
      if (u === -Math.PI) return 0;
      return u / Math.PI;
    case "triangle":
      return 1 - (2 * Math.abs(u)) / Math.PI;
  }
}

/** Exact coefficients (a_n, b_n) for n ≥ 1; a0 is 0 for all three waves. */
export function coefficients(w: FourierWave, n: number): { a: number; b: number } {
  const odd = n % 2 === 1;
  switch (w) {
    case "square":
      return { a: 0, b: odd ? 4 / (n * Math.PI) : 0 };
    case "sawtooth":
      return { a: 0, b: (2 * (odd ? 1 : -1)) / (n * Math.PI) };
    case "triangle":
      return { a: odd ? 8 / (n * n * Math.PI * Math.PI) : 0, b: 0 };
  }
}

/** S_N(x) = Σ_{n=1}^{N} a_n cos(nx) + b_n sin(nx). */
export function partialSum(w: FourierWave, N: number, x: number): number {
  let s = 0;
  for (let n = 1; n <= N; n++) {
    const { a, b } = coefficients(w, n);
    if (a !== 0) s += a * Math.cos(n * x);
    if (b !== 0) s += b * Math.sin(n * x);
  }
  return s;
}

/** Mean square (1/2π)∫ f² over a period: 1 for the square wave, 1/3 for the other two. */
export function meanSquare(w: FourierWave): number {
  return w === "square" ? 1 : 1 / 3;
}

/**
 * Fraction of the signal's power carried by harmonics 1..N (Parseval):
 * (1/2π)∫ f² = a0²/4 + ½ Σ (a_n² + b_n²).
 */
export function powerFraction(w: FourierWave, N: number): number {
  let s = 0;
  for (let n = 1; n <= N; n++) {
    const { a, b } = coefficients(w, n);
    s += (a * a + b * b) / 2;
  }
  return s / meanSquare(w);
}

/** Largest value of S_N on (0, π), found on a fine grid: the Gibbs overshoot peak for the square wave. */
export function peak(w: FourierWave, N: number, samples = 4000): number {
  let m = -Infinity;
  for (let i = 1; i < samples; i++) {
    const v = partialSum(w, N, (Math.PI * i) / samples);
    if (v > m) m = v;
  }
  return m;
}

/** Total harmonic distortion of the full wave: sqrt(Σ_{n≥2} c_n²) / c_1, with c_n² = a_n² + b_n². */
export function thd(w: FourierWave): number {
  const c1 = coefficients(w, 1);
  const p1 = c1.a * c1.a + c1.b * c1.b;
  // Total power in harmonics = 2·meanSquare (since ms = ½ Σ c_n²).
  return Math.sqrt((2 * meanSquare(w) - p1) / p1);
}
