import { describe, expect, it } from "vitest";
import { apply, classify2, eig2, expAt, nullVector, trajectory, type Mat2 } from "@/widgets/linearSystem";

describe("2x2 eigen-analysis", () => {
  it("finds real eigenvalues and eigenvectors", () => {
    const A: Mat2 = [4, 1, 2, 3];
    const e = eig2(A);
    expect(e.trace).toBe(7);
    expect(e.det).toBe(10);
    expect(e.re[0]).toBeCloseTo(5, 12);
    expect(e.re[1]).toBeCloseTo(2, 12);
    for (const { lambda, v } of e.vectors) {
      const Av = apply(A, v);
      expect(Av[0]).toBeCloseTo(lambda * v[0], 10);
      expect(Av[1]).toBeCloseTo(lambda * v[1], 10);
    }
    expect(e.vectors).toHaveLength(2);
  });

  it("reports a complex pair", () => {
    const e = eig2([0, 1, -5, -2]);
    expect(e.re[0]).toBeCloseTo(-1, 12);
    expect(e.im[0]).toBeCloseTo(2, 12);
    expect(e.im[1]).toBeCloseTo(-2, 12);
    expect(e.vectors).toHaveLength(0);
  });

  it("finds one eigenvector for a defective matrix and two for a star", () => {
    expect(eig2([3, 1, 0, 3]).vectors).toHaveLength(1);
    expect(eig2([-2, 0, 0, -2]).vectors).toHaveLength(2);
    const v = nullVector([3, 1, 0, 3], 3);
    expect(v).not.toBeNull();
    expect(Math.abs(v![1])).toBeCloseTo(0, 12);
  });
});

describe("classification", () => {
  it.each([
    [[1, 2, 3, 2], "saddle"],
    [[-3, 1, 1, -3], "stable node"],
    [[2, 1, 1, 2], "unstable node"],
    [[-1, 2, -2, -1], "stable spiral"],
    [[1, -2, 2, 1], "unstable spiral"],
    [[0, 1, -4, 0], "center"],
    [[-2, 1, 0, -2], "stable degenerate node"],
    [[2, 0, 0, 2], "unstable star"],
    [[1, 1, 1, 1], "degenerate (zero eigenvalue)"],
  ] as [Mat2, string][])("%j is a %s", (A, kind) => {
    expect(classify2(A)).toBe(kind);
  });
});

describe("matrix exponential", () => {
  const cases: Mat2[] = [
    [4, 1, 2, 3],
    [0, 1, -5, -2],
    [3, 1, 0, 3],
    [1, 2, 3, 2],
  ];

  it("is the identity at t = 0", () => {
    for (const A of cases) {
      const E = expAt(A, 0);
      [1, 0, 0, 1].forEach((x, i) => expect(E[i]).toBeCloseTo(x, 14));
    }
  });

  it("satisfies Phi' = A Phi (central difference)", () => {
    const h = 1e-5;
    for (const A of cases) {
      for (const t of [-0.7, 0.3, 1.1]) {
        const P = expAt(A, t);
        const Pm = expAt(A, t - h);
        const dP = expAt(A, t + h).map((x, i) => (x - Pm[i]!) / (2 * h));
        const AP = [
          A[0] * P[0] + A[1] * P[2],
          A[0] * P[1] + A[1] * P[3],
          A[2] * P[0] + A[3] * P[2],
          A[2] * P[1] + A[3] * P[3],
        ];
        dP.forEach((x, i) => expect(x).toBeCloseTo(AP[i]!, 4));
      }
    }
  });

  it("matches the closed form for a center: rotation by t", () => {
    const E = expAt([0, -1, 1, 0], 0.9);
    expect(E[0]).toBeCloseTo(Math.cos(0.9), 12);
    expect(E[1]).toBeCloseTo(-Math.sin(0.9), 12);
    expect(E[2]).toBeCloseTo(Math.sin(0.9), 12);
  });
});

describe("trajectories", () => {
  it("stay on the eigenvector line when started there", () => {
    const pts = trajectory([4, 1, 2, 3], [1, -2], 1, 50);
    for (const [x, y] of pts) expect(y + 2 * x).toBeCloseTo(0, 8);
    expect(pts.at(-1)![0]).toBeCloseTo(Math.exp(2), 8);
  });

  it("stop when they leave the box", () => {
    const pts = trajectory([1, 0, 0, 1], [1, 1], 100, 1000, 10);
    expect(pts.length).toBeLessThan(1001);
    expect(Math.abs(pts.at(-1)![0])).toBeGreaterThan(10);
  });

  it("close up for a center", () => {
    const pts = trajectory([0, 1, -4, 0], [1, 0], Math.PI, 200);
    expect(pts.at(-1)![0]).toBeCloseTo(1, 10);
    expect(pts.at(-1)![1]).toBeCloseTo(0, 10);
  });
});
