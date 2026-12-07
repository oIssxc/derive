import { describe, expect, it } from "vitest";
import { classify, criticalHarvest, equilibria, harvest } from "@/widgets/phaseline";

describe("phase line helpers", () => {
  it("logistic: 0 unstable, K stable", () => {
    const eq = equilibria((y) => y * (1 - y / 10), -2, 14);
    expect(eq.map((e) => e.kind)).toEqual(["unstable", "stable"]);
    expect(eq[0]!.y).toBeCloseTo(0, 6);
    expect(eq[1]!.y).toBeCloseTo(10, 6);
  });

  it("harvesting below the critical rate has two equilibria at (K/2)(1 ± sqrt(1 − 4H/(rK)))", () => {
    const eq = equilibria(harvest(1, 10, 1.6), -2, 14);
    expect(eq).toHaveLength(2);
    expect(eq[0]!.y).toBeCloseTo(2, 6);
    expect(eq[0]!.kind).toBe("unstable");
    expect(eq[1]!.y).toBeCloseTo(8, 6);
    expect(eq[1]!.kind).toBe("stable");
  });

  it("at the critical harvest rate the two merge into one semistable equilibrium", () => {
    expect(criticalHarvest(1, 10)).toBe(2.5);
    const eq = equilibria(harvest(1, 10, 2.5), -2, 14);
    expect(eq).toHaveLength(1);
    expect(eq[0]!.y).toBeCloseTo(5, 2);
    expect(eq[0]!.kind).toBe("semistable");
  });

  it("above it there are none", () => {
    expect(equilibria(harvest(1, 10, 3), -2, 14)).toHaveLength(0);
  });

  it("classify reads the sign of f on each side", () => {
    expect(classify((y) => -y, 0)).toBe("stable");
    expect(classify((y) => y, 0)).toBe("unstable");
    expect(classify((y) => y * y, 0)).toBe("semistable");
  });
});
