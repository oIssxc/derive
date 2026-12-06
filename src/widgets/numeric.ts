/** Numerical integration rules shared by widgets and tests. */
export type Rule = "left" | "right" | "midpoint" | "trapezoid" | "simpson";

export function approximate(
  f: (x: number) => number,
  a: number,
  b: number,
  n: number,
  rule: Rule,
): number {
  const h = (b - a) / n;
  let s = 0;
  switch (rule) {
    case "left":
      for (let i = 0; i < n; i++) s += f(a + i * h);
      return s * h;
    case "right":
      for (let i = 1; i <= n; i++) s += f(a + i * h);
      return s * h;
    case "midpoint":
      for (let i = 0; i < n; i++) s += f(a + (i + 0.5) * h);
      return s * h;
    case "trapezoid":
      s = f(a) + f(b);
      for (let i = 1; i < n; i++) s += 2 * f(a + i * h);
      return (s * h) / 2;
    case "simpson": {
      const m = n % 2 === 0 ? n : n + 1;
      const hh = (b - a) / m;
      s = f(a) + f(b);
      for (let i = 1; i < m; i++) s += (i % 2 ? 4 : 2) * f(a + i * hh);
      return (s * hh) / 3;
    }
  }
}

/** High-accuracy reference value (composite Simpson with many panels). */
export function reference(
  f: (x: number) => number,
  a: number,
  b: number,
): number {
  return approximate(f, a, b, 20000, "simpson");
}

/**
 * Area between f and g on [a, b]: ∫|f − g| (default), or the signed ∫(f − g)
 * when `signed` is true. Composite Simpson; accurate for the smooth curves used in widgets.
 */
export function betweenArea(
  f: (x: number) => number,
  g: (x: number) => number,
  a: number,
  b: number,
  signed = false,
): number {
  const h = signed
    ? (x: number) => f(x) - g(x)
    : (x: number) => Math.abs(f(x) - g(x));
  return approximate(h, a, b, 4000, "simpson");
}

/** Volume of the solid from revolving the region between r_outer and r_inner about an axis: π∫(R² − r²). */
export function washerVolume(
  R: (x: number) => number,
  r: (x: number) => number,
  a: number,
  b: number,
): number {
  return (
    Math.PI * approximate((x) => R(x) ** 2 - r(x) ** 2, a, b, 4000, "simpson")
  );
}

/** Volume by cylindrical shells: 2π∫ radius(x)·height(x) dx. */
export function shellVolume(
  radius: (x: number) => number,
  height: (x: number) => number,
  a: number,
  b: number,
): number {
  return (
    2 *
    Math.PI *
    approximate((x) => radius(x) * height(x), a, b, 4000, "simpson")
  );
}

/** Arc length of y = f(x) on [a, b] using a numeric derivative. */
export function arcLength(
  f: (x: number) => number,
  a: number,
  b: number,
): number {
  const d = (x: number) => (f(x + 1e-6) - f(x - 1e-6)) / 2e-6;
  return approximate((x) => Math.sqrt(1 + d(x) ** 2), a, b, 4000, "simpson");
}

export interface BisectionStep {
  lo: number;
  hi: number;
  mid: number;
}

/** Bisection on g over [a, b] (assumes a sign change). Returns the interval before each step and after the last. */
export function bisect(
  g: (x: number) => number,
  a: number,
  b: number,
  steps: number,
): BisectionStep[] {
  const out: BisectionStep[] = [];
  let lo = a;
  let hi = b;
  for (let i = 0; i < steps; i++) {
    const mid = (lo + hi) / 2;
    out.push({ lo, hi, mid });
    if (Math.sign(g(mid)) === Math.sign(g(lo))) lo = mid;
    else hi = mid;
  }
  out.push({ lo, hi, mid: (lo + hi) / 2 });
  return out;
}

/** All c in (a, b) with df(c) = target, found by scanning for sign changes and bisecting. */
export function mvtPoints(
  df: (x: number) => number,
  target: number,
  a: number,
  b: number,
  n = 2000,
): number[] {
  const g = (x: number) => df(x) - target;
  const out: number[] = [];
  const h = (b - a) / n;
  for (let i = 0; i < n; i++) {
    let lo = a + i * h + 1e-9;
    let hi = lo + h;
    let glo = g(lo);
    const ghi = g(hi);
    if (!Number.isFinite(glo) || !Number.isFinite(ghi)) continue;
    if (glo === 0) {
      out.push(lo);
      continue;
    }
    if (glo * ghi > 0) continue;
    for (let k = 0; k < 60; k++) {
      const mid = (lo + hi) / 2;
      const gm = g(mid);
      if (glo * gm <= 0) hi = mid;
      else {
        lo = mid;
        glo = gm;
      }
    }
    const r = (lo + hi) / 2;
    if (!out.some((v) => Math.abs(v - r) < 1e-6)) out.push(r);
  }
  return out;
}

/** Sign changes of g on [a, b], located by scanning n cells and bisecting. */
export function signChanges(
  g: (x: number) => number,
  a: number,
  b: number,
  n = 1200,
): number[] {
  const out: number[] = [];
  const h = (b - a) / n;
  let x0 = a;
  let g0 = g(x0);
  for (let i = 1; i <= n; i++) {
    const x1 = a + i * h;
    const g1 = g(x1);
    if (Number.isFinite(g0) && Number.isFinite(g1) && g0 * g1 < 0) {
      let lo = x0;
      let hi = x1;
      let glo = g0;
      for (let k = 0; k < 50; k++) {
        const m = (lo + hi) / 2;
        const gm = g(m);
        if (glo * gm <= 0) hi = m;
        else {
          lo = m;
          glo = gm;
        }
      }
      out.push((lo + hi) / 2);
    } else if (g1 === 0 && Number.isFinite(g0) && g0 !== 0) {
      const g2 = g(x1 + h);
      if (Number.isFinite(g2) && g0 * g2 < 0) out.push(x1);
    }
    x0 = x1;
    g0 = g1;
  }
  return out;
}

/** Split [a, b] at the given points into intervals labeled by the sign of g at their midpoints. */
export function signIntervals(
  g: (x: number) => number,
  a: number,
  b: number,
  cuts: number[],
): { lo: number; hi: number; sign: 1 | -1 | 0 }[] {
  const pts = [
    a,
    ...cuts.filter((c) => c > a && c < b).sort((p, q) => p - q),
    b,
  ];
  const out: { lo: number; hi: number; sign: 1 | -1 | 0 }[] = [];
  for (let i = 0; i + 1 < pts.length; i++) {
    const lo = pts[i]!;
    const hi = pts[i + 1]!;
    const v = g((lo + hi) / 2);
    out.push({ lo, hi, sign: v > 0 ? 1 : v < 0 ? -1 : 0 });
  }
  return out;
}

export type NewtonStep = {
  n: number;
  x: number;
  fx: number;
  dfx: number;
  next: number;
};

/** Newton's method iterates from x0; stops early if f′ vanishes or the iterate blows up. */
export function newtonSteps(
  f: (x: number) => number,
  df: (x: number) => number,
  x0: number,
  maxSteps = 8,
): NewtonStep[] {
  const out: NewtonStep[] = [];
  let x = x0;
  for (let n = 0; n < maxSteps; n++) {
    const fx = f(x);
    const dfx = df(x);
    if (!Number.isFinite(fx) || !Number.isFinite(dfx) || dfx === 0) break;
    const next = x - fx / dfx;
    out.push({ n, x, fx, dfx, next });
    if (!Number.isFinite(next) || Math.abs(next) > 1e6) break;
    x = next;
  }
  return out;
}

/** Running integral of f from a, sampled at n + 1 evenly spaced points on [a, b] (trapezoid rule). */
export function cumulativeIntegral(
  f: (t: number) => number,
  a: number,
  b: number,
  n = 400,
): number[] {
  const h = (b - a) / n;
  const out = [0];
  let acc = 0;
  let prev = f(a);
  for (let i = 1; i <= n; i++) {
    const cur = f(a + i * h);
    acc += ((prev + cur) / 2) * h;
    out.push(acc);
    prev = cur;
  }
  return out;
}
