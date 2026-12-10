/** Pure helpers for the AliasingDemo and ZPlaneExplorer widgets (sampling, aliasing, z-plane frequency response). */

/**
 * The apparent (alias) frequency of a sinusoid of frequency f sampled at rate fs.
 * Returns the signed offset f - k fs closest to 0 (k = nearest integer to f/fs), its absolute value
 * (the frequency in [0, fs/2] that reconstruction produces) and the image index k.
 */
export function aliasOf(f: number, fs: number): { signed: number; apparent: number; k: number; aliased: boolean } {
  const k = Math.round(f / fs);
  const signed = f - k * fs;
  const apparent = Math.abs(signed);
  return { signed, apparent, k, aliased: Math.abs(apparent - Math.abs(f)) > 1e-9 };
}

/** Samples x[n] = cos(2π f n/fs + phi) for t in [0, tEnd]. */
export function sampleCos(f: number, fs: number, phi: number, tEnd: number): { t: number; v: number }[] {
  const out: { t: number; v: number }[] = [];
  const N = Math.floor(tEnd * fs + 1e-9);
  for (let n = 0; n <= N; n++) {
    const t = n / fs;
    out.push({ t, v: Math.cos(2 * Math.PI * f * t + phi) });
  }
  return out;
}

/**
 * The bandlimited reconstruction of the samples of cos(2π f t + phi) at rate fs, in closed form:
 * the ideal low-pass (cutoff fs/2) keeps only the image of frequency closest to 0, cos(2π fa t ± phi).
 * At exactly fa = fs/2 the samples are cos(πn + phi) and only the cos(phi) part survives.
 */
export function reconstructed(f: number, fs: number, phi: number): (t: number) => number {
  const { signed } = aliasOf(f, fs);
  if (Math.abs(Math.abs(signed) - fs / 2) < 1e-12) {
    return (t) => Math.cos(phi) * Math.cos(Math.PI * fs * t);
  }
  return (t) => Math.cos(2 * Math.PI * signed * t + phi);
}

/** Whittaker–Shannon interpolation from a finite list of samples (for checking reconstructed()). */
export function sincInterp(samples: number[], fs: number, t: number): number {
  let s = 0;
  for (let n = 0; n < samples.length; n++) {
    const u = fs * t - n;
    s += (samples[n] ?? 0) * (Math.abs(u) < 1e-12 ? 1 : Math.sin(Math.PI * u) / (Math.PI * u));
  }
  return s;
}

export type C = { re: number; im: number };
export const polar = (r: number, th: number): C => ({ re: r * Math.cos(th), im: r * Math.sin(th) });
const absDiff = (a: C, b: C) => Math.hypot(a.re - b.re, a.im - b.im);

/** |H(e^{jω})| for H(z) = K Π(z - z_i)/Π(z - p_i). */
export function zMagnitude(zeros: C[], poles: C[], w: number, K = 1): number {
  const u = { re: Math.cos(w), im: Math.sin(w) };
  let num = Math.abs(K);
  for (const z of zeros) num *= absDiff(u, z);
  let den = 1;
  for (const p of poles) den *= absDiff(u, p);
  return num / den;
}

/** Monic quadratic coefficients [1, c1, c2] of (z - r)(z - r̄) for a conjugate pair. */
export function pairCoeffs(r: C): [number, number, number] {
  return [1, -2 * r.re, r.re * r.re + r.im * r.im];
}

/**
 * Impulse response of H(z) = (1 + b1 z^-1 + b2 z^-2)/(1 + a1 z^-1 + a2 z^-2) for n = 0..N-1,
 * from y[n] = x[n] + b1 x[n-1] + b2 x[n-2] - a1 y[n-1] - a2 y[n-2].
 */
export function biquadImpulse(b: [number, number, number], a: [number, number, number], N: number): number[] {
  const y: number[] = [];
  for (let n = 0; n < N; n++) {
    const x = (k: number) => (k === 0 ? 1 : 0);
    let v = b[0] * x(n) + b[1] * x(n - 1) + b[2] * x(n - 2);
    if (n >= 1) v -= a[1] * (y[n - 1] ?? 0);
    if (n >= 2) v -= a[2] * (y[n - 2] ?? 0);
    y.push(v / a[0]);
  }
  return y;
}

/** Largest pole radius decides stability of a causal system. */
export function zStability(poles: C[]): "stable" | "marginal" | "unstable" {
  const r = Math.max(...poles.map((p) => Math.hypot(p.re, p.im)));
  if (r < 1 - 1e-9) return "stable";
  if (r <= 1 + 1e-9) return "marginal";
  return "unstable";
}
