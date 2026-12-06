/** Numerical integration rules shared by widgets and tests. */
export type Rule = 'left' | 'right' | 'midpoint' | 'trapezoid' | 'simpson';

export function approximate(f: (x: number) => number, a: number, b: number, n: number, rule: Rule): number {
  const h = (b - a) / n;
  let s = 0;
  switch (rule) {
    case 'left':
      for (let i = 0; i < n; i++) s += f(a + i * h);
      return s * h;
    case 'right':
      for (let i = 1; i <= n; i++) s += f(a + i * h);
      return s * h;
    case 'midpoint':
      for (let i = 0; i < n; i++) s += f(a + (i + 0.5) * h);
      return s * h;
    case 'trapezoid':
      s = f(a) + f(b);
      for (let i = 1; i < n; i++) s += 2 * f(a + i * h);
      return (s * h) / 2;
    case 'simpson': {
      const m = n % 2 === 0 ? n : n + 1;
      const hh = (b - a) / m;
      s = f(a) + f(b);
      for (let i = 1; i < m; i++) s += (i % 2 ? 4 : 2) * f(a + i * hh);
      return (s * hh) / 3;
    }
  }
}

/** High-accuracy reference value (composite Simpson with many panels). */
export function reference(f: (x: number) => number, a: number, b: number): number {
  return approximate(f, a, b, 20000, 'simpson');
}

/**
 * Area between f and g on [a, b]: ∫|f − g| (default), or the signed ∫(f − g)
 * when `signed` is true. Composite Simpson; accurate for the smooth curves used in widgets.
 */
export function betweenArea(f: (x: number) => number, g: (x: number) => number, a: number, b: number, signed = false): number {
  const h = signed ? (x: number) => f(x) - g(x) : (x: number) => Math.abs(f(x) - g(x));
  return approximate(h, a, b, 4000, 'simpson');
}

/** Volume of the solid from revolving the region between r_outer and r_inner about an axis: π∫(R² − r²). */
export function washerVolume(R: (x: number) => number, r: (x: number) => number, a: number, b: number): number {
  return Math.PI * approximate((x) => R(x) ** 2 - r(x) ** 2, a, b, 4000, 'simpson');
}

/** Volume by cylindrical shells: 2π∫ radius(x)·height(x) dx. */
export function shellVolume(radius: (x: number) => number, height: (x: number) => number, a: number, b: number): number {
  return 2 * Math.PI * approximate((x) => radius(x) * height(x), a, b, 4000, 'simpson');
}

/** Arc length of y = f(x) on [a, b] using a numeric derivative. */
export function arcLength(f: (x: number) => number, a: number, b: number): number {
  const d = (x: number) => (f(x + 1e-6) - f(x - 1e-6)) / 2e-6;
  return approximate((x) => Math.sqrt(1 + d(x) ** 2), a, b, 4000, 'simpson');
}

export interface BisectionStep {
  lo: number;
  hi: number;
  mid: number;
}

/** Bisection on g over [a, b] (assumes a sign change). Returns the interval before each step and after the last. */
export function bisect(g: (x: number) => number, a: number, b: number, steps: number): BisectionStep[] {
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
