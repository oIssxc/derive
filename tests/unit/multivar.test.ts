import { describe, expect, it } from "vitest";
import { circleIntegrals, directionalDerivative, diskIntegral, divCurl, partials, surfaceMesh, tangentPlane } from "@/widgets/multivar";

describe("surface numerics", () => {
  const f = (x: number, y: number) => x * x - y * y;
  it("computes partial derivatives", () => {
    const [fx, fy] = partials(f, 1, 2);
    expect(fx).toBeCloseTo(2, 6);
    expect(fy).toBeCloseTo(-4, 6);
  });
  it("builds the tangent plane", () => {
    const T = tangentPlane((x, y) => x * x + y * y, 1, 1);
    expect(T.z0).toBe(2);
    expect(T.at(2, 1)).toBeCloseTo(4, 6);
  });
  it("gives the directional derivative (max along the gradient)", () => {
    const g = (x: number, y: number) => 3 * x + 4 * y;
    expect(directionalDerivative(g, 0, 0, Math.atan2(4, 3))).toBeCloseTo(5, 6);
    expect(directionalDerivative(g, 0, 0, 0)).toBeCloseTo(3, 6);
  });
  it("meshes a grid", () => {
    const m = surfaceMesh(f, 1, 4);
    expect(m.positions.length).toBe(25 * 3);
    expect(m.indices.length).toBe(4 * 4 * 6);
    expect(m.heights[0]).toBeCloseTo(0, 6); // f(-1, -1) = 0
  });
});

describe("vector field numerics", () => {
  const rot = (x: number, y: number): [number, number] => [-y, x];
  const src = (x: number, y: number): [number, number] => [x, y];
  it("computes divergence and curl", () => {
    expect(divCurl(rot, 0.3, -0.2).curl).toBeCloseTo(2, 6);
    expect(divCurl(rot, 0.3, -0.2).div).toBeCloseTo(0, 6);
    expect(divCurl(src, 1, 1).div).toBeCloseTo(2, 6);
  });
  it("matches Green's theorem on a circle", () => {
    const F = (x: number, y: number): [number, number] => [x * y, x * x + y];
    const { circulation, flux } = circleIntegrals(F, 0.5, 0.2, 1.3);
    expect(circulation).toBeCloseTo(diskIntegral((x, y) => divCurl(F, x, y).curl, 0.5, 0.2, 1.3), 3);
    expect(flux).toBeCloseTo(diskIntegral((x, y) => divCurl(F, x, y).div, 0.5, 0.2, 1.3), 3);
    expect(circleIntegrals(rot, 0, 0, 2).circulation).toBeCloseTo(8 * Math.PI, 6);
  });
});
