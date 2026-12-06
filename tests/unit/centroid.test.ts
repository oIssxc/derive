import { describe, expect, it } from "vitest";
import { centroid, regionFor } from "@/widgets/centroid";

describe("centroid numerics", () => {
  it("matches the textbook centroids", () => {
    const lens = centroid(regionFor("lens"));
    expect(lens.A).toBeCloseTo(1 / 6, 6);
    expect(lens.xbar).toBeCloseTo(1 / 2, 6);
    expect(lens.ybar).toBeCloseTo(2 / 5, 6);
    const s = centroid(regionFor("sqrt"));
    expect(s.xbar).toBeCloseTo(12 / 5, 3);
    expect(s.ybar).toBeCloseTo(3 / 4, 4);
    const cap = centroid(regionFor("cap"));
    expect(cap.xbar).toBeCloseTo(0, 6);
    expect(cap.ybar).toBeCloseTo(12 / 5, 6);
    const half = centroid(regionFor("semicircle"));
    expect(half.ybar).toBeCloseTo(8 / (3 * Math.PI), 3);
  });

  it("Pappus: 2π ȳ A equals the disk-method volume about the x-axis", () => {
    const r = regionFor("decay", 2);
    const c = centroid(r);
    const disk = Math.PI * (1 - Math.exp(-4)) / 2; // ∫_0^2 π e^{-2x} dx
    expect(2 * Math.PI * c.ybar * c.A).toBeCloseTo(disk, 6);
  });
});
