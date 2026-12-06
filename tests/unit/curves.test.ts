import { describe, expect, it } from "vitest";
import { PARAM_CURVES, conicR, lissajous, paramArcLength, paramArea, polarArcLength, polarArea } from "@/widgets/curves";

describe("parametric and polar numerics", () => {
  it("circle: length 2π, and ∫ y x' dt = −π for counterclockwise travel", () => {
    expect(paramArcLength(PARAM_CURVES.circle)).toBeCloseTo(2 * Math.PI, 8);
    expect(paramArea(PARAM_CURVES.circle)).toBeCloseTo(-Math.PI, 8);
  });
  it("one arch of the cycloid has length 8 and area 3π", () => {
    const c = PARAM_CURVES.cycloid;
    expect(paramArcLength(c, 0, 2 * Math.PI)).toBeCloseTo(8, 6);
    expect(paramArea(c, 0, 2 * Math.PI)).toBeCloseTo(3 * Math.PI, 8);
  });
  it("cardioid r = 1 + cos θ: area 3π/2, length 8", () => {
    const r = (th: number) => 1 + Math.cos(th);
    expect(polarArea(r, 0, 2 * Math.PI)).toBeCloseTo((3 * Math.PI) / 2, 8);
    expect(polarArcLength(r, 0, 2 * Math.PI)).toBeCloseTo(8, 4);
  });
  it("rose r = cos 2θ: total area π/2", () => {
    expect(polarArea((th) => Math.cos(2 * th), 0, 2 * Math.PI)).toBeCloseTo(Math.PI / 2, 8);
  });
  it("ellipse as a polar conic: area πab", () => {
    const e = 0.5;
    const d = 3;
    const a = (e * d) / (1 - e * e);
    const b = a * Math.sqrt(1 - e * e);
    expect(polarArea(conicR(e, d), 0, 2 * Math.PI)).toBeCloseTo(Math.PI * a * b, 6);
  });
  it("a 1:1 Lissajous with phase π/2 is a circle", () => {
    const c = lissajous(1, 1, Math.PI / 2);
    for (const t of [0.3, 1.7, 4]) expect(c.x(t) ** 2 + c.y(t) ** 2).toBeCloseTo(1, 12);
  });
});
