import { describe, expect, it } from "vitest";
import {
  PRESETS,
  classifyTraceDet,
  defaults,
  directionField,
  findEquilibria,
  jacobian,
  newton2,
  rk4Orbit,
} from "@/widgets/nonlinear";

describe("nonlinear phase-portrait numerics", () => {
  it("classifies from trace and determinant", () => {
    expect(classifyTraceDet(0, -1)).toBe("saddle");
    expect(classifyTraceDet(-3, 2)).toBe("stable node");
    expect(classifyTraceDet(3, 2)).toBe("unstable node");
    expect(classifyTraceDet(-1, 5)).toBe("stable spiral");
    expect(classifyTraceDet(1, 5)).toBe("unstable spiral");
    expect(classifyTraceDet(0, 4)).toBe("center");
    expect(classifyTraceDet(1, 0)).toBe("degenerate");
  });

  it("computes the Jacobian of the pendulum", () => {
    const F = PRESETS.pendulum.field({ k: 2 });
    const [[a, b], [c, d]] = jacobian(F, Math.PI, 0);
    expect(a).toBeCloseTo(0, 6);
    expect(b).toBeCloseTo(1, 6);
    expect(c).toBeCloseTo(2, 5);
    expect(d).toBeCloseTo(0, 6);
  });

  it("Newton finds the competing-species coexistence point", () => {
    const F = PRESETS.competing.field({ a: 0.5, b: 0.5 });
    const r = newton2(F, 0.6, 0.6);
    expect(r?.[0]).toBeCloseTo(2 / 3, 9);
    expect(r?.[1]).toBeCloseTo(2 / 3, 9);
  });

  it("finds and classifies all pendulum equilibria in the window", () => {
    const P = PRESETS.pendulum;
    const eqs = findEquilibria(P.field(defaults(P)), P.x, P.y);
    const xs = eqs.map((e) => e.x);
    expect(eqs.length).toBe(5);
    expect(xs[0]).toBeCloseTo(-2 * Math.PI, 6);
    expect(xs[4]).toBeCloseTo(2 * Math.PI, 6);
    expect(eqs.map((e) => e.kind)).toEqual(["center", "saddle", "center", "saddle", "center"]);
  });

  it("competing species: weak competition gives a stable coexistence node, strong gives a saddle", () => {
    const P = PRESETS.competing;
    const weak = findEquilibria(P.field({ a: 0.5, b: 0.5 }), P.x, P.y);
    expect(weak.length).toBe(4);
    expect(weak.find((e) => e.x > 0.1 && e.y > 0.1)?.kind).toBe("stable node");
    const strong = findEquilibria(P.field({ a: 1.5, b: 1.5 }), P.x, P.y);
    expect(strong.find((e) => e.x > 0.1 && e.y > 0.1)?.kind).toBe("saddle");
  });

  it("logistic prey turns the coexistence point into a stable spiral", () => {
    const P = PRESETS.predprey;
    const eqs = findEquilibria(P.field({ K: 2, c: 0.5 }), P.x, P.y);
    const co = eqs.find((e) => e.x > 0.1 && e.y > 0.1);
    expect(co?.x).toBeCloseTo(0.5, 8);
    expect(co?.y).toBeCloseTo(0.75, 8);
    expect(co?.kind).toBe("stable spiral");
  });

  it("undamped pendulum orbits conserve energy", () => {
    const F = PRESETS.pendulum.field({ k: 1 });
    const E = (x: number, y: number) => y * y / 2 + 1 - Math.cos(x);
    const pts = rk4Orbit(F, 2, 0, 30, 3000);
    const last = pts.at(-1)!;
    expect(E(last[0], last[1])).toBeCloseTo(E(2, 0), 6);
  });

  it("van der Pol orbits approach a limit cycle of amplitude about 2", () => {
    const F = PRESETS.vanderpol.field({ mu: 1 });
    for (const [x0, y0] of [[0.1, 0], [3.5, 3]] as const) {
      const pts = rk4Orbit(F, x0, y0, 60, 12000);
      const tail = pts.slice(-3000);
      const amp = Math.max(...tail.map((p) => Math.abs(p[0])));
      expect(amp).toBeGreaterThan(1.95);
      expect(amp).toBeLessThan(2.05);
    }
  });

  it("integrates backward in time", () => {
    const F = PRESETS.vanderpol.field({ mu: 1 });
    const fwd = rk4Orbit(F, 0.5, 0.5, 1, 400);
    const end = fwd.at(-1)!;
    const back = rk4Orbit(F, end[0], end[1], -1, 400);
    expect(back.at(-1)![0]).toBeCloseTo(0.5, 7);
    expect(back.at(-1)![1]).toBeCloseTo(0.5, 7);
  });

  it("direction-field arrows point along the field", () => {
    const F = PRESETS.vanderpol.field({ mu: 1 });
    const arrows = directionField(F, [-4, 4], [-6, 6], 8, 6);
    expect(arrows.length).toBeGreaterThan(40);
    for (const [[x1, y1], [x2, y2]] of arrows) {
      const [u, v] = F((x1 + x2) / 2, (y1 + y2) / 2);
      expect((x2 - x1) * u + (y2 - y1) * v).toBeGreaterThan(0);
    }
  });
});
