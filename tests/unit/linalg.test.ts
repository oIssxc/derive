import { describe, expect, it } from "vitest";
import {
  alignment,
  applyRowOp,
  classifySolution,
  combo2,
  det2,
  echelonStatus,
  eigenLines,
  fAdd,
  fDiv,
  fMul,
  fStr,
  fTex,
  frac,
  mul2,
  nextRowOp,
  orbit,
  parseFrac,
  polyFit,
  powerIteration,
  rowOpTex,
  rref,
  svd2,
  toFMatrix,
  transpose2,
  type Mat2,
} from "@/widgets/linalg";

const asStr = (M: ReturnType<typeof toFMatrix>) => M.map((r) => r.map(fStr));

describe("fractions", () => {
  it("normalizes sign and lowest terms", () => {
    expect(frac(4, -6)).toEqual({ n: -2, d: 3 });
    expect(frac(0, -5)).toEqual({ n: 0, d: 1 });
  });
  it("does arithmetic exactly", () => {
    expect(fStr(fAdd(frac(1, 3), frac(1, 6)))).toBe("1/2");
    expect(fStr(fMul(frac(-2, 3), frac(9, 4)))).toBe("-3/2");
    expect(fStr(fDiv(frac(1, 2), frac(-1, 4)))).toBe("-2");
  });
  it("parses user input", () => {
    expect(parseFrac("-3/4")).toEqual({ n: -3, d: 4 });
    expect(parseFrac("2.5")).toEqual({ n: 5, d: 2 });
    expect(parseFrac("1/0")).toBeNull();
    expect(parseFrac("abc")).toBeNull();
  });
  it("formats TeX", () => {
    expect(fTex(frac(-3, 4))).toBe("-\\tfrac{3}{4}");
    expect(fTex(frac(7))).toBe("7");
  });
});

describe("row reduction", () => {
  const A = toFMatrix([
    [1, 2, -1, 1],
    [2, 4, 0, 6],
  ]);
  it("applies the three row operations", () => {
    const S = applyRowOp(A, { kind: "swap", i: 0, j: 1 });
    expect(asStr(S)[0]).toEqual(["2", "4", "0", "6"]);
    const K = applyRowOp(A, { kind: "scale", i: 1, c: frac(1, 2) });
    expect(asStr(K)[1]).toEqual(["1", "2", "0", "3"]);
    const D = applyRowOp(A, { kind: "add", i: 1, j: 0, c: frac(-2) });
    expect(asStr(D)[1]).toEqual(["0", "0", "2", "4"]);
    expect(() => applyRowOp(A, { kind: "scale", i: 0, c: frac(0) })).toThrow();
  });
  it("reduces to RREF and reads off a free variable", () => {
    const { R, steps } = rref(A, 3);
    expect(asStr(R)).toEqual([
      ["1", "2", "0", "3"],
      ["0", "0", "1", "2"],
    ]);
    expect(steps.length).toBeGreaterThan(0);
    expect(echelonStatus(R, 3)).toEqual({ echelon: true, reduced: true });
    expect(classifySolution(R, 3)).toEqual({ kind: "infinite", free: [1], pivots: [0, 2] });
    expect(nextRowOp(R, 3)).toBeNull();
  });
  it("detects an inconsistent system", () => {
    const { R } = rref(toFMatrix([[1, 1, 1], [2, 2, 3]]), 2);
    expect(classifySolution(R, 2).kind).toBe("none");
  });
  it("detects a unique solution", () => {
    const { R } = rref(toFMatrix([[2, 1, 5], [1, -1, 1]]), 2);
    expect(asStr(R)).toEqual([["1", "0", "2"], ["0", "1", "1"]]);
    expect(classifySolution(R, 2).kind).toBe("unique");
  });
  it("labels row operations", () => {
    expect(rowOpTex({ kind: "add", i: 1, j: 0, c: frac(-2) })).toBe("R_{2} \\to R_{2} - 2R_{1}");
    expect(rowOpTex({ kind: "add", i: 2, j: 0, c: frac(1) })).toBe("R_{3} \\to R_{3} + R_{1}");
    expect(rowOpTex({ kind: "swap", i: 0, j: 2 })).toBe("R_{1} \\leftrightarrow R_{3}");
  });
  it("recognizes non-echelon matrices", () => {
    expect(echelonStatus(toFMatrix([[0, 1], [1, 0]])).echelon).toBe(false);
    expect(echelonStatus(toFMatrix([[2, 1], [0, 3]]))).toEqual({ echelon: true, reduced: false });
  });
});

describe("2x2 maps", () => {
  const A: Mat2 = [4, 1, 2, 3];
  it("multiplies, transposes and takes determinants", () => {
    expect(det2(A)).toBe(10);
    expect(mul2(A, [1, 0, 0, 1])).toEqual(A);
    expect(transpose2(A)).toEqual([4, 2, 1, 3]);
  });
  it("finds eigen-directions (none for a rotation)", () => {
    const lines = eigenLines(A);
    expect(lines.map((l) => Math.round(l.lambda)).sort()).toEqual([2, 5]);
    expect(eigenLines([0, -1, 1, 0])).toEqual([]);
  });
  it("measures alignment of x and Ax", () => {
    expect(alignment(A, [1 / Math.SQRT2, 1 / Math.SQRT2])).toBeCloseTo(0, 6);
    expect(alignment([0, -1, 1, 0], [1, 0])).toBeCloseTo(Math.PI / 2, 6);
  });
  it("computes an SVD that reassembles A", () => {
    for (const M of [[3, 0, 4, 5], [1, 2, 2, 4], [0, -2, 1, 0], [2, 1, 1, 2]] as Mat2[]) {
      const { U, S, V } = svd2(M);
      const back = mul2(mul2(U, [S[0], 0, 0, S[1]]), transpose2(V));
      back.forEach((x, k) => expect(x).toBeCloseTo(M[k]!, 9));
      expect(S[0]).toBeGreaterThanOrEqual(S[1]);
      const UtU = mul2(transpose2(U), U);
      expect(UtU[0]).toBeCloseTo(1, 9);
      expect(UtU[1]).toBeCloseTo(0, 9);
    }
    const { S } = svd2([3, 0, 4, 5]);
    expect(S[0]).toBeCloseTo(3 * Math.sqrt(5), 9);
    expect(S[1]).toBeCloseTo(Math.sqrt(5), 9);
  });
});

describe("least squares and iteration", () => {
  it("fits the line through (0,6), (1,0), (2,0)", () => {
    const { coef, sse } = polyFit([[0, 6], [1, 0], [2, 0]], 1);
    expect(coef[0]).toBeCloseTo(5, 9);
    expect(coef[1]).toBeCloseTo(-3, 9);
    expect(sse).toBeCloseTo(6, 9);
  });
  it("fits a parabola exactly through three points", () => {
    const { coef, sse } = polyFit([[0, 1], [1, 2], [2, 5]], 2);
    [1, 0, 1].forEach((v, k) => expect(coef[k]).toBeCloseTo(v, 9));
    expect(sse).toBeCloseTo(0, 9);
  });
  it("iterates a map and finds the dominant eigenvalue", () => {
    expect(orbit([0.5, 0, 0, 0.5], [4, 4], 3)).toEqual([[4, 4], [2, 2], [1, 1], [0.5, 0.5]]);
    const it2 = powerIteration([4, 1, 2, 3], [1, 0], 40);
    expect(it2.at(-1)!.estimate).toBeCloseTo(5, 6);
  });
  it("solves for combination coefficients", () => {
    expect(combo2([1, 0], [1, 1], [3, 2])).toEqual([1, 2]);
    expect(combo2([1, 2], [2, 4], [1, 1])).toBeNull();
  });
});
