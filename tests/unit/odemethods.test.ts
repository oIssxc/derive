import { describe, expect, it } from "vitest";
import { finalError, observedOrder, solve, step } from "@/widgets/odemethods";

describe("one-step ODE methods", () => {
  const f = (t: number, y: number) => t + y;
  it("reproduces the hand computations for y' = t + y, y(0) = 1", () => {
    expect(solve("euler", f, 0, 1, 0.1, 2)[2]![1]).toBeCloseTo(1.22, 12);
    expect(solve("heun", f, 0, 1, 0.1, 2)[2]![1]).toBeCloseTo(1.24205, 12);
    expect(step("rk4", f, 0, 1, 0.2)).toBeCloseTo(1.2428, 12);
  });

  it("observed orders on y' = y approach 1, 2 and 4", () => {
    const g = (_t: number, y: number) => y;
    const ex = (t: number) => Math.exp(t);
    const ord = (m: "euler" | "heun" | "rk4") => observedOrder(finalError(m, g, ex, 0, 1, 0.01, 100), finalError(m, g, ex, 0, 1, 0.005, 200));
    expect(ord("euler")).toBeCloseTo(1, 1);
    expect(ord("heun")).toBeCloseTo(2, 1);
    expect(ord("rk4")).toBeCloseTo(4, 1);
  });

  it("Euler on y' = -y is unstable for h > 2", () => {
    const g = (_t: number, y: number) => -y;
    const pts = solve("euler", g, 0, 1, 3, 10);
    expect(Math.abs(pts[10]![1])).toBe(1024);
  });
});
