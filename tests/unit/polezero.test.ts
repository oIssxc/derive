import { describe, expect, it } from "vitest";
import { buildSystem, cx, magnitude, overshootFormula, type SystemSpec } from "@/widgets/polezero";

const spec = (o: Partial<SystemSpec>): SystemSpec => ({ mode: "complex", sigma: -1, omega: 2, p1: -1, p2: -3, zero: null, ...o });

/** Check h'' + a1 h' + a0 h = 0 for t > 0 and the step response's derivative equals h. */
function checkOde(s: SystemSpec) {
  const sys = buildSystem(s);
  const d = 1e-4;
  for (const t of [0.3, 1.2, 2.5]) {
    const h = sys.h;
    const d1 = (h(t + d) - h(t - d)) / (2 * d);
    const d2 = (h(t + d) - 2 * h(t) + h(t - d)) / (d * d);
    expect(d2 + sys.a1 * d1 + sys.a0 * h(t)).toBeCloseTo(0, 3);
    expect((sys.step(t + d) - sys.step(t - d)) / (2 * d)).toBeCloseTo(h(t), 5);
  }
  expect(sys.step(0)).toBeCloseTo(0, 12);
  return sys;
}

describe("pole-zero system", () => {
  it("matches the closed form for H = 5/(s^2 + 2s + 5)", () => {
    const sys = checkOde(spec({}));
    expect(sys.K).toBeCloseTo(5, 12);
    // h = (5/2) e^{-t} sin 2t
    for (const t of [0.2, 1, 3]) expect(sys.h(t)).toBeCloseTo(2.5 * Math.exp(-t) * Math.sin(2 * t), 10);
    // step = 1 - e^{-t}(cos 2t + ½ sin 2t)
    for (const t of [0.2, 1, 3]) expect(sys.step(t)).toBeCloseTo(1 - Math.exp(-t) * (Math.cos(2 * t) + 0.5 * Math.sin(2 * t)), 10);
    expect(sys.stability).toBe("stable");
    expect(magnitude(sys, 0)).toBeCloseTo(1, 12);
  });

  it("handles distinct real poles and a zero", () => {
    const sys = checkOde(spec({ mode: "real", p1: -1, p2: -3, zero: -2 }));
    // H = K(s + 2)/((s + 1)(s + 3)), K = 3/2 so that H(0) = 1; h = K(½e^{-t} + ½e^{-3t})
    expect(sys.K).toBeCloseTo(1.5, 12);
    expect(sys.h(0.7)).toBeCloseTo(1.5 * 0.5 * (Math.exp(-0.7) + Math.exp(-2.1)), 10);
    expect(sys.step(40)).toBeCloseTo(1, 8);
  });

  it("handles a repeated pole", () => {
    const sys = checkOde(spec({ mode: "real", p1: -2, p2: -2 }));
    expect(sys.repeated).toBe(true);
    // H = 4/(s + 2)^2, h = 4 t e^{-2t}
    expect(sys.h(0.9)).toBeCloseTo(4 * 0.9 * Math.exp(-1.8), 10);
    expect(sys.step(30)).toBeCloseTo(1, 8);
  });

  it("classifies stability", () => {
    expect(buildSystem(spec({ sigma: 0.5 })).stability).toBe("unstable");
    expect(buildSystem(spec({ sigma: 0 })).stability).toBe("marginal");
    expect(buildSystem(spec({ mode: "real", p1: 0, p2: 0 })).stability).toBe("unstable");
    expect(buildSystem(spec({ mode: "real", p1: 0, p2: -1 })).stability).toBe("marginal");
  });

  it("gives the textbook overshoot for a pure second-order pair", () => {
    const sys = buildSystem(spec({ sigma: -1, omega: 3 }));
    let peak = 0;
    for (let t = 0; t < 10; t += 0.001) peak = Math.max(peak, sys.step(t));
    expect((peak - 1) * 100).toBeCloseTo(overshootFormula(sys.zeta), 1);
    expect(sys.zeta).toBeCloseTo(1 / Math.sqrt(10), 12);
    expect(sys.H(cx(0, 0)).re).toBeCloseTo(1, 12);
  });
});
