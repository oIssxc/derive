import { describe, expect, it } from "vitest";
import { PLATES, centerOfPressure, centroidForce, plateForce, type PlateShape } from "@/widgets/hydro";

describe("submerged plate numerics", () => {
  it("the strip integral equals pressure-at-centroid times area for every shape and depth", () => {
    for (const s of Object.keys(PLATES) as PlateShape[]) {
      for (const d of [0, 0.5, 3]) {
        const p = PLATES[s];
        // The circle's square-root edge converges slowly; allow 0.05 %.
        expect(Math.abs(plateForce(p, d) - centroidForce(p, d)) / centroidForce(p, d)).toBeLessThan(5e-4);
      }
    }
  });

  it("rectangle with top edge at the surface: F = 9800·(1)(4), center of pressure at 2/3 of the height", () => {
    expect(plateForce(PLATES.rectangle, 0)).toBeCloseTo(39200, 3);
    expect(centerOfPressure(PLATES.rectangle, 0)).toBeCloseTo(4 / 3, 6);
  });

  it("the center of pressure sits below the centroid and approaches it as the plate sinks", () => {
    const p = PLATES.circle;
    const shallow = centerOfPressure(p, 0) - (0 + p.centroid);
    const deep = centerOfPressure(p, 20) - (20 + p.centroid);
    expect(shallow).toBeGreaterThan(0);
    expect(deep).toBeGreaterThan(0);
    expect(deep).toBeLessThan(shallow);
  });

  it("widths match the stated areas", () => {
    for (const p of Object.values(PLATES)) {
      let a = 0;
      const n = 20000;
      for (let i = 0; i < n; i++) a += p.w(((i + 0.5) * p.H) / n) * (p.H / n);
      expect(a).toBeCloseTo(p.area, 3);
    }
  });
});
