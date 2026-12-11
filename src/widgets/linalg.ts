/**
 * Pure numerics for the Linear Algebra widgets (unit-tested in tests/unit/linalg.test.ts):
 * exact fractions and row operations (RowReducer), 2x2 maps, eigen-directions and the SVD
 * (MatrixTransform, EigenExplorer, SvdExplorer), least-squares fits (LeastSquaresFit) and
 * iterated maps x_{k+1} = A x_k (DynamicalSystem).
 */
import { eig2, type Mat2, type Vec2 } from "./linearSystem";

export type { Mat2, Vec2 };

// ------------------------------------------------------------------ exact fractions

export interface Frac {
  n: number;
  d: number;
}

function gcd(a: number, b: number): number {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) [a, b] = [b, a % b];
  return a || 1;
}

export function frac(n: number, d = 1): Frac {
  if (d === 0) throw new Error("zero denominator");
  if (!Number.isInteger(n) || !Number.isInteger(d)) throw new Error("fractions need integers");
  const g = gcd(n, d);
  const s = d < 0 ? -1 : 1;
  return { n: (s * n) / g + 0, d: (s * d) / g };
}

export const fAdd = (a: Frac, b: Frac) => frac(a.n * b.d + b.n * a.d, a.d * b.d);
export const fSub = (a: Frac, b: Frac) => frac(a.n * b.d - b.n * a.d, a.d * b.d);
export const fMul = (a: Frac, b: Frac) => frac(a.n * b.n, a.d * b.d);
export const fDiv = (a: Frac, b: Frac) => frac(a.n * b.d, a.d * b.n);
export const fIsZero = (a: Frac) => a.n === 0;
export const fEq = (a: Frac, b: Frac) => a.n === b.n && a.d === b.d;

/** Plain-text fraction ("-3/4", "2"). */
export function fStr(a: Frac): string {
  return a.d === 1 ? `${a.n}` : `${a.n}/${a.d}`;
}

/** TeX fraction ("-\\tfrac{3}{4}", "2"). */
export function fTex(a: Frac): string {
  if (a.d === 1) return `${a.n}`;
  return `${a.n < 0 ? "-" : ""}\\tfrac{${Math.abs(a.n)}}{${a.d}}`;
}

/** Parse "3", "-2/5" or "1.5" (decimals with up to 6 places). Returns null when invalid. */
export function parseFrac(s: string): Frac | null {
  const t = s.trim();
  const m = t.match(/^(-?\d+)\s*\/\s*(-?\d+)$/);
  if (m) {
    const d = Number(m[2]);
    return d === 0 ? null : frac(Number(m[1]), d);
  }
  if (/^-?\d+(\.\d{1,6})?$/.test(t)) {
    const [, dec = ""] = t.split(".");
    const d = 10 ** dec.length;
    return frac(Math.round(Number(t) * d), d);
  }
  return null;
}

export type FMatrix = Frac[][];

export function toFMatrix(rows: number[][]): FMatrix {
  return rows.map((r) => r.map((x) => frac(x)));
}

// ------------------------------------------------------------------ row operations

export type RowOp =
  | { kind: "swap"; i: number; j: number }
  | { kind: "scale"; i: number; c: Frac }
  | { kind: "add"; i: number; j: number; c: Frac }; // R_i <- R_i + c R_j

export function applyRowOp(M: FMatrix, op: RowOp): FMatrix {
  const out = M.map((r) => r.slice());
  if (op.kind === "swap") {
    [out[op.i], out[op.j]] = [out[op.j]!, out[op.i]!];
  } else if (op.kind === "scale") {
    if (fIsZero(op.c)) throw new Error("scaling a row by 0 is not a row operation");
    out[op.i] = out[op.i]!.map((x) => fMul(x, op.c));
  } else {
    if (op.i === op.j) throw new Error("add a multiple of a different row");
    const src = out[op.j]!;
    out[op.i] = out[op.i]!.map((x, k) => fAdd(x, fMul(op.c, src[k]!)));
  }
  return out;
}

/** Row-operation label in TeX: R_1 \leftrightarrow R_2, R_2 \to 3R_2, R_3 \to R_3 - 2R_1. */
export function rowOpTex(op: RowOp): string {
  const R = (k: number) => `R_{${k + 1}}`;
  if (op.kind === "swap") return `${R(op.i)} \\leftrightarrow ${R(op.j)}`;
  if (op.kind === "scale") return `${R(op.i)} \\to ${fTex(op.c)}\\,${R(op.i)}`;
  const neg = op.c.n < 0;
  const mag = frac(Math.abs(op.c.n), op.c.d);
  const coef = fEq(mag, frac(1)) ? "" : fTex(mag);
  return `${R(op.i)} \\to ${R(op.i)} ${neg ? "-" : "+"} ${coef}${R(op.j)}`;
}

function pivotCol(row: Frac[], cols: number): number {
  for (let k = 0; k < cols; k++) if (!fIsZero(row[k]!)) return k;
  return -1;
}

/** Echelon / reduced echelon test. `cols` limits the pivot search (the coefficient part of an augmented matrix). */
export function echelonStatus(M: FMatrix, cols = M[0]?.length ?? 0): { echelon: boolean; reduced: boolean } {
  let last = -1;
  let zeroSeen = false;
  let reduced = true;
  for (let i = 0; i < M.length; i++) {
    const p = pivotCol(M[i]!, M[i]!.length);
    if (p === -1) {
      zeroSeen = true;
      continue;
    }
    if (zeroSeen || p <= last) return { echelon: false, reduced: false };
    last = p;
    if (p < cols) {
      if (!fEq(M[i]![p]!, frac(1))) reduced = false;
      for (let r = 0; r < M.length; r++) if (r !== i && !fIsZero(M[r]![p]!)) reduced = false;
    }
  }
  return { echelon: true, reduced };
}

/** The next Gauss-Jordan step (forward elimination first, then back substitution), or null when M is in RREF. */
export function nextRowOp(M: FMatrix, cols = M[0]?.length ?? 0): RowOp | null {
  const m = M.length;
  let r = 0;
  const pivots: [number, number][] = [];
  for (let c = 0; c < cols && r < m; c++) {
    let p = -1;
    for (let i = r; i < m; i++) if (!fIsZero(M[i]![c]!)) { p = i; break; }
    if (p === -1) continue;
    if (p !== r) return { kind: "swap", i: r, j: p };
    for (let i = r + 1; i < m; i++) {
      if (!fIsZero(M[i]![c]!)) return { kind: "add", i, j: r, c: fDiv(frac(-M[i]![c]!.n, M[i]![c]!.d), M[r]![c]!) };
    }
    pivots.push([r, c]);
    r++;
  }
  for (const [pr, pc] of pivots) {
    if (!fEq(M[pr]![pc]!, frac(1))) return { kind: "scale", i: pr, c: fDiv(frac(1), M[pr]![pc]!) };
  }
  for (let k = pivots.length - 1; k >= 0; k--) {
    const [pr, pc] = pivots[k]!;
    for (let i = 0; i < pr; i++) {
      if (!fIsZero(M[i]![pc]!)) return { kind: "add", i, j: pr, c: frac(-M[i]![pc]!.n, M[i]![pc]!.d) };
    }
  }
  return null;
}

/** Full RREF by repeated nextRowOp (also returns the steps). */
export function rref(M: FMatrix, cols = M[0]?.length ?? 0): { R: FMatrix; steps: RowOp[] } {
  let R = M;
  const steps: RowOp[] = [];
  for (let guard = 0; guard < 200; guard++) {
    const op = nextRowOp(R, cols);
    if (!op) return { R, steps };
    steps.push(op);
    R = applyRowOp(R, op);
  }
  throw new Error("rref did not finish");
}

/** Read an augmented RREF: inconsistent, unique or infinitely many (free variable columns listed). */
export function classifySolution(R: FMatrix, cols: number): { kind: "none" | "unique" | "infinite"; free: number[]; pivots: number[] } {
  const pivots: number[] = [];
  for (const row of R) {
    const p = pivotCol(row, row.length);
    if (p === -1) continue;
    if (p >= cols) return { kind: "none", free: [], pivots };
    pivots.push(p);
  }
  const free = [...Array(cols).keys()].filter((c) => !pivots.includes(c));
  return { kind: free.length ? "infinite" : "unique", free, pivots };
}

// ------------------------------------------------------------------ 2x2 maps, eigen, SVD

export const apply2 = ([a, b, c, d]: Mat2, [x, y]: Vec2): Vec2 => [a * x + b * y, c * x + d * y];
export const det2 = ([a, b, c, d]: Mat2) => a * d - b * c;
export const mul2 = ([a, b, c, d]: Mat2, [e, f, g, h]: Mat2): Mat2 => [a * e + b * g, a * f + b * h, c * e + d * g, c * f + d * h];
export const transpose2 = ([a, b, c, d]: Mat2): Mat2 => [a, c, b, d];

/** Real eigen-directions of a 2x2 matrix (empty when the eigenvalues are complex). */
export function eigenLines(A: Mat2): { lambda: number; v: Vec2 }[] {
  const e = eig2(A);
  return e.im[0] !== 0 ? [] : e.vectors;
}

/** Eigen summary for display: real or complex pair, trace and determinant. */
export function eigenSummary(A: Mat2) {
  const e = eig2(A);
  return { trace: e.trace, det: e.det, complex: e.im[0] !== 0, re: e.re, im: e.im, vectors: e.vectors };
}

/** Angle between x and Ax in radians in [0, π] (0 or π means x is an eigenvector). */
export function alignment(A: Mat2, x: Vec2): number {
  const y = apply2(A, x);
  const ny = Math.hypot(y[0], y[1]);
  const nx = Math.hypot(x[0], x[1]);
  if (ny < 1e-12 || nx < 1e-12) return 0;
  const c = (x[0] * y[0] + x[1] * y[1]) / (nx * ny);
  return Math.acos(Math.max(-1, Math.min(1, c)));
}

/**
 * SVD of a real 2x2 matrix: A = U Σ V^T with U, V rotations or reflections given as matrices,
 * σ1 >= σ2 >= 0. Computed from the eigen-decomposition of A^T A.
 */
export function svd2(A: Mat2): { U: Mat2; S: [number, number]; V: Mat2 } {
  const [a, b, c, d] = A;
  // A^T A = [[p, q], [q, r]]
  const p = a * a + c * c;
  const q = a * b + c * d;
  const r = b * b + d * d;
  const theta = 0.5 * Math.atan2(2 * q, p - r);
  const v1: Vec2 = [Math.cos(theta), Math.sin(theta)];
  const v2: Vec2 = [-Math.sin(theta), Math.cos(theta)];
  const Av1 = apply2(A, v1);
  const Av2 = apply2(A, v2);
  let s1 = Math.hypot(...Av1);
  let s2 = Math.hypot(...Av2);
  let V: Mat2 = [v1[0], v2[0], v1[1], v2[1]];
  let u1: Vec2 = s1 > 1e-12 ? [Av1[0] / s1, Av1[1] / s1] : [1, 0];
  let u2: Vec2 = s2 > 1e-12 ? [Av2[0] / s2, Av2[1] / s2] : [-u1[1], u1[0]];
  if (s2 > s1) {
    [s1, s2] = [s2, s1];
    [u1, u2] = [u2, u1];
    V = [v2[0], v1[0], v2[1], v1[1]];
  }
  if (s2 <= 1e-12) u2 = [-u1[1], u1[0]];
  return { U: [u1[0], u2[0], u1[1], u2[1]], S: [s1, s2], V };
}

/** Points of the unit circle (closed polygon). */
export function unitCircle(n = 96): Vec2[] {
  return Array.from({ length: n + 1 }, (_, k) => {
    const t = (2 * Math.PI * k) / n;
    return [Math.cos(t), Math.sin(t)] as Vec2;
  });
}

// ------------------------------------------------------------------ least squares

/** Least-squares fit y ≈ c0 + c1 x + ... + c_deg x^deg via the normal equations (deg 1 or 2). */
export function polyFit(pts: Vec2[], deg: 1 | 2): { coef: number[]; sse: number } {
  const n = deg + 1;
  const M = Array.from({ length: n }, () => Array(n).fill(0) as number[]);
  const rhs = Array(n).fill(0) as number[];
  for (const [x, y] of pts) {
    const pw = Array.from({ length: n }, (_, k) => x ** k);
    for (let i = 0; i < n; i++) {
      rhs[i]! += pw[i]! * y;
      for (let j = 0; j < n; j++) M[i]![j]! += pw[i]! * pw[j]!;
    }
  }
  const coef = solveDense(M, rhs);
  return { coef, sse: sse(pts, coef) };
}

export function evalPoly(coef: number[], x: number): number {
  return coef.reduce((s, c, k) => s + c * x ** k, 0);
}

export function sse(pts: Vec2[], coef: number[]): number {
  return pts.reduce((s, [x, y]) => s + (y - evalPoly(coef, x)) ** 2, 0);
}

/** Gaussian elimination with partial pivoting (small dense systems). */
export function solveDense(M: number[][], b: number[]): number[] {
  const n = b.length;
  const A = M.map((r, i) => [...r, b[i]!]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let i = c + 1; i < n; i++) if (Math.abs(A[i]![c]!) > Math.abs(A[p]![c]!)) p = i;
    if (Math.abs(A[p]![c]!) < 1e-12) throw new Error("singular system");
    [A[c], A[p]] = [A[p]!, A[c]!];
    for (let i = c + 1; i < n; i++) {
      const f = A[i]![c]! / A[c]![c]!;
      for (let k = c; k <= n; k++) A[i]![k]! -= f * A[c]![k]!;
    }
  }
  const x = Array(n).fill(0) as number[];
  for (let i = n - 1; i >= 0; i--) {
    let s = A[i]![n]!;
    for (let k = i + 1; k < n; k++) s -= A[i]![k]! * x[k]!;
    x[i] = s / A[i]![i]!;
  }
  return x;
}

// ------------------------------------------------------------------ iterated maps and power iteration

export function orbit(A: Mat2, x0: Vec2, steps: number, bound = 1e6): Vec2[] {
  const out: Vec2[] = [x0];
  let x = x0;
  for (let k = 0; k < steps; k++) {
    x = apply2(A, x);
    if (!Number.isFinite(x[0]) || Math.hypot(x[0], x[1]) > bound) break;
    out.push(x);
  }
  return out;
}

/** Power iteration: normalized iterates and Rayleigh-quotient estimates of the dominant eigenvalue. */
export function powerIteration(A: Mat2, x0: Vec2, steps: number): { x: Vec2; estimate: number }[] {
  const out: { x: Vec2; estimate: number }[] = [];
  let x = x0;
  for (let k = 0; k < steps; k++) {
    const y = apply2(A, x);
    const n = Math.hypot(y[0], y[1]);
    if (n < 1e-300) break;
    const xn: Vec2 = [y[0] / n, y[1] / n];
    const Ax = apply2(A, xn);
    out.push({ x: xn, estimate: xn[0] * Ax[0] + xn[1] * Ax[1] });
    x = xn;
  }
  return out;
}

/** Coefficients (c1, c2) with c1 v1 + c2 v2 = b, or null when v1, v2 are dependent. */
export function combo2(v1: Vec2, v2: Vec2, b: Vec2): [number, number] | null {
  const D = v1[0] * v2[1] - v2[0] * v1[1];
  if (Math.abs(D) < 1e-12) return null;
  return [(b[0] * v2[1] - v2[0] * b[1]) / D, (v1[0] * b[1] - b[0] * v1[1]) / D];
}
