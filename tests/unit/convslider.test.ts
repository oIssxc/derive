import { describe, expect, it } from "vitest";
import { convolveAt, overlapProduct, shape, shapeArea } from "@/widgets/convslider";

describe("convolution slider numerics", () => {
  it("defines causal shapes", () => {
    expect(shape("rect", -0.1)).toBe(0);
    expect(shape("rect", 0.5)).toBe(1);
    expect(shape("rect", 1.2)).toBe(0);
    expect(shape("tri", 1)).toBeCloseTo(1, 12);
    expect(shape("tri", 1.5)).toBeCloseTo(0.5, 12);
    expect(shape("exp", 2, 0.5)).toBeCloseTo(Math.exp(-1), 12);
  });
  it("rect * rect is a triangle", () => {
    for (const t of [0.3, 0.8, 1.4, 1.9]) expect(convolveAt("rect", "rect", t)).toBeCloseTo(t <= 1 ? t : 2 - t, 2);
    expect(convolveAt("rect", "rect", 2.5)).toBeCloseTo(0, 6);
  });
  it("rect * exp charges and then decays", () => {
    const a = 2;
    for (const t of [0.4, 0.9]) expect(convolveAt("rect", "exp", t, a)).toBeCloseTo((1 - Math.exp(-a * t)) / a, 3);
    for (const t of [1.5, 3]) expect(convolveAt("rect", "exp", t, a)).toBeCloseTo(((Math.exp(a) - 1) / a) * Math.exp(-a * t), 3);
  });
  it("exp * exp is t e^{-at}, and the operation commutes", () => {
    for (const t of [0.5, 1.7, 3.2]) expect(convolveAt("exp", "exp", t, 1.5)).toBeCloseTo(t * Math.exp(-1.5 * t), 5);
    for (const t of [0.6, 1.3, 2.4]) expect(convolveAt("tri", "exp", t, 1)).toBeCloseTo(convolveAt("exp", "tri", t, 1), 4);
  });
  it("areas multiply", () => {
    let s = 0;
    const dt = 0.01;
    for (let t = 0; t < 4; t += dt) s += convolveAt("rect", "tri", t + dt / 2, 1, 200) * dt;
    expect(s).toBeCloseTo(shapeArea("rect") * shapeArea("tri"), 2);
    expect(overlapProduct("rect", "rect", 0.5, 0.2)).toBe(1);
  });
});
