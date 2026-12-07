/** Pure helpers for the PhaseLine widget: equilibria of an autonomous y' = f(y) and their stability. */

export type Stability = "stable" | "unstable" | "semistable";
export type Equilibrium = { y: number; kind: Stability };

/** Classify an equilibrium c of y' = f(y) by the sign of f just left and right of c. */
export function classify(f: (y: number) => number, c: number, d = 1e-4): Stability {
  const l = f(c - d);
  const r = f(c + d);
  if (l > 0 && r < 0) return "stable";
  if (l < 0 && r > 0) return "unstable";
  return "semistable";
}

/**
 * Equilibria of y' = f(y) on [lo, hi]: sign changes are refined by bisection; a sampled local
 * minimum of |f| below `tol` without a sign change is reported as a double (tangent) root.
 */
export function equilibria(f: (y: number) => number, lo: number, hi: number, n = 2000, tol = 1e-6): Equilibrium[] {
  const out: number[] = [];
  const h = (hi - lo) / n;
  const ys = Array.from({ length: n + 1 }, (_, k) => lo + k * h);
  const fs = ys.map(f);
  for (let k = 0; k < n; k++) {
    const a = fs[k] as number;
    const b = fs[k + 1] as number;
    const yk = ys[k] as number;
    if (a === 0) {
      out.push(yk);
      continue;
    }
    if (a * b < 0) {
      let x0 = yk;
      let x1 = ys[k + 1] as number;
      let f0 = a;
      for (let i = 0; i < 60; i++) {
        const m = (x0 + x1) / 2;
        const fm = f(m);
        if (f0 * fm <= 0) x1 = m;
        else {
          x0 = m;
          f0 = fm;
        }
      }
      out.push((x0 + x1) / 2);
    } else if (k > 0 && Math.abs(a) < tol && Math.abs(a) <= Math.abs(fs[k - 1] as number) && Math.abs(a) <= Math.abs(b)) {
      out.push(yk);
    }
  }
  if (fs[n] === 0) out.push(hi);
  const merged: number[] = [];
  for (const c of out) if (!merged.some((m) => Math.abs(m - c) < 2 * h)) merged.push(c);
  return merged.map((c) => ({ y: c, kind: classify(f, c, Math.max(1e-4, 3 * h)) }));
}

/** Logistic growth with constant harvesting: y' = r y (1 − y/K) − H. */
export const harvest = (r: number, K: number, H: number) => (y: number) => r * y * (1 - y / K) - H;

/** Critical harvest rate rK/4: above it every population collapses (saddle-node bifurcation). */
export const criticalHarvest = (r: number, K: number) => (r * K) / 4;
