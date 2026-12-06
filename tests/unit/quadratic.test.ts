import { describe, expect, it } from "vitest";
import { quadraticInfo, vertexForm } from "@/widgets/quadratic";

describe("quadratic numerics", () => {
  it("finds two real roots and the vertex", () => {
    const q = quadraticInfo(1, -2, -3);
    expect(q.disc).toBe(16);
    expect(q.roots).toEqual([-1, 3]);
    expect(q.vertex).toEqual([1, -4]);
  });
  it("handles a double root", () => {
    const q = quadraticInfo(1, -4, 4);
    expect(q.roots).toEqual([2]);
  });
  it("returns complex roots when the discriminant is negative", () => {
    const q = quadraticInfo(1, 2, 5);
    expect(q.roots).toEqual([]);
    expect(q.complex[0]![0]).toBeCloseTo(-1, 12);
    expect(q.complex[0]![1]).toBeCloseTo(2, 12);
  });
  it("is stable when b^2 dominates 4ac", () => {
    const q = quadraticInfo(1, 1e8, 1);
    expect(q.roots[1]!).toBeCloseTo(-1e-8, 20);
  });
  it("gives the vertex form", () => {
    expect(vertexForm(2, 8, 3)).toEqual({ a: 2, h: -2, k: -5 });
  });
});
