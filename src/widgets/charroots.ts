/** Characteristic roots of a y'' + b y' + c y = 0 and the closed-form IVP solution (pure, unit-tested). */

export type RootKind = "distinct" | "repeated" | "complex";

export interface CharRootInfo {
  kind: RootKind;
  disc: number;
  /** Real roots r1 <= r2 (distinct), the double root r1 = r2 (repeated), or alpha ± i beta (complex). */
  r1: number;
  r2: number;
  alpha: number;
  beta: number;
}

/** Roots of a r^2 + b r + c = 0 (a != 0). A discriminant within a relative 1e-9 of zero counts as repeated. */
export function charRoots(a: number, b: number, c: number): CharRootInfo {
  const disc = b * b - 4 * a * c;
  const scale = b * b + Math.abs(4 * a * c) + 1e-300;
  if (Math.abs(disc) <= 1e-9 * scale) {
    const r = -b / (2 * a);
    return { kind: "repeated", disc: 0, r1: r, r2: r, alpha: r, beta: 0 };
  }
  if (disc > 0) {
    const s = Math.sqrt(disc);
    const x1 = (-b - s) / (2 * a);
    const x2 = (-b + s) / (2 * a);
    return { kind: "distinct", disc, r1: Math.min(x1, x2), r2: Math.max(x1, x2), alpha: -b / (2 * a), beta: 0 };
  }
  const alpha = -b / (2 * a);
  const beta = Math.sqrt(-disc) / (2 * Math.abs(a));
  return { kind: "complex", disc, r1: alpha, r2: alpha, alpha, beta };
}

export interface IvpSolution {
  info: CharRootInfo;
  /** Constants: y = c1 e^{r1 t} + c2 e^{r2 t}, (c1 + c2 t) e^{r t}, or e^{alpha t}(c1 cos beta t + c2 sin beta t). */
  c1: number;
  c2: number;
  y: (t: number) => number;
  /** For complex roots, the envelope amplitude sqrt(c1^2 + c2^2); otherwise 0. */
  amplitude: number;
}

/** Solve a y'' + b y' + c y = 0 with y(0) = y0, y'(0) = v0. */
export function solveIvp(a: number, b: number, c: number, y0: number, v0: number): IvpSolution {
  const info = charRoots(a, b, c);
  if (info.kind === "distinct") {
    const { r1, r2 } = info;
    const c2 = (v0 - r1 * y0) / (r2 - r1);
    const c1 = y0 - c2;
    return { info, c1, c2, amplitude: 0, y: (t) => c1 * Math.exp(r1 * t) + c2 * Math.exp(r2 * t) };
  }
  if (info.kind === "repeated") {
    const r = info.r1;
    const c1 = y0;
    const c2 = v0 - r * y0;
    return { info, c1, c2, amplitude: 0, y: (t) => (c1 + c2 * t) * Math.exp(r * t) };
  }
  const { alpha, beta } = info;
  const c1 = y0;
  const c2 = (v0 - alpha * y0) / beta;
  return {
    info,
    c1,
    c2,
    amplitude: Math.hypot(c1, c2),
    y: (t) => Math.exp(alpha * t) * (c1 * Math.cos(beta * t) + c2 * Math.sin(beta * t)),
  };
}

/** Plain-English regime: damping names when b, c > 0 (a > 0), otherwise growth/neutral by the largest real part. */
export function regime(a: number, b: number, c: number): string {
  const info = charRoots(a, b, c);
  const maxRe = info.kind === "distinct" ? info.r2 : info.alpha;
  const tol = 1e-9;
  if (a > 0 && b > 0 && c > 0) {
    return info.kind === "distinct" ? "overdamped" : info.kind === "repeated" ? "critically damped" : "underdamped";
  }
  if (info.kind === "complex" && Math.abs(info.alpha) < tol) return "undamped (pure oscillation)";
  if (maxRe > tol) return info.kind === "complex" ? "growing oscillation (unstable)" : "exponential growth (unstable)";
  if (Math.abs(maxRe) <= tol) return "neutral (a root at 0)";
  return "decaying";
}
