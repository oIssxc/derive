/** Numerics for planar linear systems x' = A x, A = [[a, b], [c, d]] (pure, unit-tested; used by LinearPhasePortrait). */

export type Mat2 = [number, number, number, number]; // a, b, c, d (row-major)
export type Vec2 = [number, number];

export interface Eig2 {
  trace: number;
  det: number;
  /** trace^2 - 4 det */
  disc: number;
  /** Real parts and imaginary parts of the two eigenvalues (im >= 0 for the first). */
  re: [number, number];
  im: [number, number];
  /** Unit real eigenvectors when the eigenvalues are real (one entry per independent direction found). */
  vectors: { lambda: number; v: Vec2 }[];
}

const EPS = 1e-9;

function unit(v: Vec2): Vec2 {
  const L = Math.hypot(v[0], v[1]);
  return L < EPS ? [0, 0] : [v[0] / L, v[1] / L];
}

/** A nonzero solution of (A - λI) v = 0 for a real λ, or null when A - λI = 0 (every vector works). */
export function nullVector([a, b, c, d]: Mat2, lambda: number): Vec2 | null {
  const r1: Vec2 = [a - lambda, b];
  const r2: Vec2 = [c, d - lambda];
  const n1 = Math.hypot(r1[0], r1[1]);
  const n2 = Math.hypot(r2[0], r2[1]);
  const scale = Math.max(1, Math.abs(a), Math.abs(b), Math.abs(c), Math.abs(d));
  if (Math.max(n1, n2) < 1e-7 * scale) return null;
  const r = n1 >= n2 ? r1 : r2;
  // perpendicular to the larger row
  return unit([-r[1], r[0]]);
}

export function eig2(A: Mat2): Eig2 {
  const [a, b, c, d] = A;
  const trace = a + d;
  const det = a * d - b * c;
  const disc = trace * trace - 4 * det;
  const m = trace / 2;
  const scale = Math.max(1, trace * trace);
  if (disc < -1e-12 * scale) {
    const w = Math.sqrt(-disc) / 2;
    return { trace, det, disc, re: [m, m], im: [w, -w], vectors: [] };
  }
  const r = Math.sqrt(Math.max(0, disc)) / 2;
  const l1 = m + r;
  const l2 = m - r;
  const vectors: { lambda: number; v: Vec2 }[] = [];
  if (r * 2 > 1e-9 * Math.sqrt(scale)) {
    const v1 = nullVector(A, l1);
    const v2 = nullVector(A, l2);
    if (v1) vectors.push({ lambda: l1, v: v1 });
    if (v2) vectors.push({ lambda: l2, v: v2 });
  } else {
    const v = nullVector(A, m);
    if (v) vectors.push({ lambda: m, v });
    else {
      vectors.push({ lambda: m, v: [1, 0] }, { lambda: m, v: [0, 1] });
    }
  }
  return { trace, det, disc, re: [l1, l2], im: [0, 0], vectors };
}

export type Kind =
  | "saddle"
  | "stable node"
  | "unstable node"
  | "stable spiral"
  | "unstable spiral"
  | "center"
  | "stable degenerate node"
  | "unstable degenerate node"
  | "stable star"
  | "unstable star"
  | "degenerate (zero eigenvalue)";

/** Classification of the origin from trace and determinant (same rules as the content verifier). */
export function classify2(A: Mat2, tol = 1e-9): Kind {
  const [a, b, c, d] = A;
  const T = a + d;
  const D = a * d - b * c;
  const disc = T * T - 4 * D;
  if (D < -tol) return "saddle";
  if (Math.abs(D) <= tol) return "degenerate (zero eigenvalue)";
  if (Math.abs(T) <= tol) return "center";
  const side = T < 0 ? "stable" : "unstable";
  if (disc < -tol) return `${side} spiral`;
  if (disc > tol) return `${side} node`;
  if (Math.abs(b) <= tol && Math.abs(c) <= tol) return `${side} star`;
  return `${side} degenerate node`;
}

/**
 * Exact e^{At} for a 2x2 matrix. Writing A = mI + N with m = tr/2, N^2 = q I where q = m^2 - det,
 * so e^{At} = e^{mt} (C(t) I + S(t) N) with C = cosh/cos and S = sinh/sin over sqrt|q| (S = t when q = 0).
 */
export function expAt(A: Mat2, t: number): Mat2 {
  const [a, b, c, d] = A;
  const m = (a + d) / 2;
  const q = m * m - (a * d - b * c);
  let C: number;
  let S: number;
  if (Math.abs(q) < 1e-12) {
    C = 1;
    S = t;
  } else if (q > 0) {
    const r = Math.sqrt(q);
    C = Math.cosh(r * t);
    S = Math.sinh(r * t) / r;
  } else {
    const w = Math.sqrt(-q);
    C = Math.cos(w * t);
    S = Math.sin(w * t) / w;
  }
  const g = Math.exp(m * t);
  return [g * (C + S * (a - m)), g * S * b, g * S * c, g * (C + S * (d - m))];
}

export function apply(M: Mat2, v: Vec2): Vec2 {
  return [M[0] * v[0] + M[1] * v[1], M[2] * v[0] + M[3] * v[1]];
}

/**
 * Sampled trajectory through x0 at t = 0, for t in [0, tMax] (forward) or [0, -tMax] (backward),
 * stopping once it leaves the box |x|, |y| <= bound.
 */
export function trajectory(A: Mat2, x0: Vec2, tMax: number, n = 400, bound = 50): Vec2[] {
  const pts: Vec2[] = [];
  for (let k = 0; k <= n; k++) {
    const p = apply(expAt(A, (tMax * k) / n), x0);
    if (!Number.isFinite(p[0]) || !Number.isFinite(p[1])) break;
    pts.push(p);
    if (Math.abs(p[0]) > bound || Math.abs(p[1]) > bound) break;
  }
  return pts;
}
