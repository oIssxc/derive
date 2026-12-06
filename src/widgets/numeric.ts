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
