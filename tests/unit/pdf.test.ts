import { describe, expect, it } from "vitest";
import { density, numericMean, prob, type Dist } from "@/widgets/pdf";

describe("PDF numerics", () => {
  const cases: [Dist, number][] = [
    ["uniform", 4],
    ["exponential", 2],
    ["normal", 1.5],
    ["triangular", 0.3],
    ["triangular", 0.8],
  ];
  it("each density integrates to 1 and has the stated mean and median", () => {
    for (const [d, p] of cases) {
      const D = density(d, p);
      expect(prob(D, D.lo, 60, 200000)).toBeCloseTo(1, 3);
      expect(numericMean(D)).toBeCloseTo(D.mean, 2);
      expect(prob(D, D.lo, D.median, 200000)).toBeCloseTo(0.5, 3);
    }
  });
  it("exponential survival P(X > t) = e^(-t/mean)", () => {
    const D = density("exponential", 2);
    expect(prob(D, 3, 60, 200000)).toBeCloseTo(Math.exp(-1.5), 4);
  });
});
