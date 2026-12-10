import { describe, expect, it } from "vitest";
import {
  E_CHARGE,
  EPS0,
  K,
  M_ELECTRON,
  M_PROTON,
  capAtQ,
  capAtV,
  capacitance,
  contourSegments,
  cyclotron,
  diskField,
  diskFieldNumeric,
  elementField,
  fieldAt,
  fieldLines,
  fmtSI,
  infiniteLineField,
  infinitePlaneField,
  pointField,
  potentialAt,
  pushParticle,
  ringField,
  ringFieldNumeric,
  rodField,
  rodFieldNumeric,
  selectorSpeed,
  simpson,
  traceFieldLine,
  type Charge,
  type FieldsAt,
} from "@/widgets/em";

const rel = (a: number, b: number) => Math.abs(a - b) / Math.abs(b);

describe("point charges", () => {
  const single: Charge[] = [{ x: 0, y: 0, q: 2 }];

  it("E = kq/r² and V = kq/r for one charge (cm, nC)", () => {
    const [ex, ey] = fieldAt(single, 3, 0);
    expect(rel(ex, (K * 2e-9) / 0.03 ** 2)).toBeLessThan(1e-12);
    expect(ey).toBe(0);
    expect(rel(potentialAt(single, 0, 3), (K * 2e-9) / 0.03)).toBeLessThan(1e-12);
  });

  it("E = −∇V (numerical gradient) for a dipole", () => {
    const dip: Charge[] = [
      { x: -2, y: 0, q: 3 },
      { x: 2, y: 1, q: -1.5 },
    ];
    for (const [x, y] of [
      [0.5, 2],
      [-4, -3],
      [3, -1],
    ] as const) {
      const h = 1e-4; // cm
      const gx = (potentialAt(dip, x + h, y) - potentialAt(dip, x - h, y)) / (2 * h * 0.01);
      const gy = (potentialAt(dip, x, y + h) - potentialAt(dip, x, y - h)) / (2 * h * 0.01);
      const [ex, ey] = fieldAt(dip, x, y);
      expect(rel(-gx, ex)).toBeLessThan(1e-5);
      expect(rel(-gy, ey)).toBeLessThan(1e-5);
    }
  });

  it("dipole field on the perpendicular bisector points from + to −", () => {
    const dip: Charge[] = [
      { x: -1, y: 0, q: 1 },
      { x: 1, y: 0, q: -1 },
    ];
    const [ex, ey] = fieldAt(dip, 0, 5);
    expect(ex).toBeGreaterThan(0);
    expect(Math.abs(ey)).toBeLessThan(1e-9 * Math.abs(ex));
    expect(potentialAt(dip, 0, 5)).toBeCloseTo(0, 9);
  });

  it("a single charge's field lines are radial straight lines", () => {
    const t = traceFieldLine(single, [0.25, 0.25], 1, { bound: 8 });
    for (const [x, y] of t.points) expect(Math.abs(x - y)).toBeLessThan(1e-9);
    expect(t.endsAt).toBe(-1);
  });

  it("field-line count is proportional to |q|; dipole lines end on the negative charge", () => {
    expect(fieldLines(single, { perNc: 6 })).toHaveLength(12);
    const dip: Charge[] = [
      { x: -3, y: 0, q: 2 },
      { x: 3, y: 0, q: -2 },
    ];
    const lines = fieldLines(dip, { perNc: 6, bound: 40, maxSteps: 4000 });
    const ending = lines.filter((l) => {
      const p = l[l.length - 1]!;
      return Math.hypot(p[0] - 3, p[1]) < 1e-9;
    });
    // symmetric dipole: lines leaving + near the axis land on −; the outermost may escape the box
    expect(ending.length).toBeGreaterThanOrEqual(8);
    // every line is oriented along E: V drops along it
    for (const l of lines) {
      const a = l[2]!;
      const b = l[l.length - 3]!;
      expect(potentialAt(dip, a[0], a[1])).toBeGreaterThan(potentialAt(dip, b[0], b[1]));
    }
  });

  it("equipotential contours of a single charge are circles of radius kq/V", () => {
    const V0 = 900; // volts
    const r = (K * 2e-9) / V0 / 0.01; // cm
    const segs = contourSegments((x, y) => potentialAt(single, x, y), [-10, 10], [-10, 10], 120, 120, V0);
    expect(segs.length).toBeGreaterThan(20);
    for (const s of segs) for (const p of s) expect(Math.abs(Math.hypot(p[0], p[1]) - r)).toBeLessThan(0.05);
  });
});

describe("continuous distributions: closed forms vs Simpson integration of dE", () => {
  const Q = 5e-9;
  it("simpson is exact for cubics", () => {
    expect(simpson((x) => x ** 3 - 2 * x, 0, 2, 4)).toBeCloseTo(0, 12);
  });

  it.each([0.01, 0.05, 0.2, 1])("rod at x = %f m", (x) => {
    const [ex, ey] = rodFieldNumeric(Q, 0.2, x, 2000);
    expect(rel(ex, rodField(Q, 0.2, x))).toBeLessThan(1e-6);
    expect(Math.abs(ey)).toBeLessThan(1e-9 * ex);
  });

  it.each([0.01, 0.05, 0.2, 1])("ring at x = %f m", (x) => {
    const [ex, ey] = ringFieldNumeric(Q, 0.1, x);
    expect(rel(ex, ringField(Q, 0.1, x))).toBeLessThan(1e-9);
    expect(Math.abs(ey)).toBeLessThan(1e-9 * ex);
  });

  it.each([0.01, 0.05, 0.2, 1])("disk at x = %f m", (x) => {
    expect(rel(diskFieldNumeric(Q, 0.1, x, 2000), diskField(Q, 0.1, x))).toBeLessThan(1e-6);
  });

  it("far field → kQ/x² for all three", () => {
    const x = 50;
    for (const E of [rodField(Q, 0.2, x), ringField(Q, 0.1, x), diskField(Q, 0.1, x)]) expect(rel(E, pointField(Q, x))).toBeLessThan(1e-4);
  });

  it("near field → infinite line 2kλ/x and infinite plane σ/(2ε0)", () => {
    expect(rel(rodField(Q, 0.2, 1e-4), infiniteLineField(Q / 0.2, 1e-4))).toBeLessThan(1e-5);
    const sigma = Q / (Math.PI * 0.01);
    expect(rel(diskField(Q, 0.1, 1e-6), infinitePlaneField(sigma))).toBeLessThan(1e-4);
    expect(rel(infinitePlaneField(sigma), sigma / (2 * EPS0))).toBeLessThan(1e-3);
  });

  it("ring field is maximal at x = R/√2 and zero at the centre", () => {
    const R = 0.1;
    const xm = R / Math.SQRT2;
    expect(ringField(Q, R, xm)).toBeGreaterThan(ringField(Q, R, xm * 1.01));
    expect(ringField(Q, R, xm)).toBeGreaterThan(ringField(Q, R, xm * 0.99));
    expect(ringField(Q, R, 0)).toBe(0);
  });

  it("symmetric elements cancel sideways and add along the axis", () => {
    const a = elementField(1e-10, 0.1, 0.05, 0);
    const b = elementField(1e-10, 0.1, -0.05, 0);
    expect(a[1] + b[1]).toBeCloseTo(0, 12);
    expect(a[0]).toBeCloseTo(b[0], 12);
    expect(a[0]).toBeGreaterThan(0);
  });
});

describe("parallel-plate capacitor", () => {
  const p = { A: 0.01, d: 1e-3, kappa: 1 };
  it("C = κε0A/d, U = ½CV² = Q²/2C = ½ε0E²·Ad", () => {
    const s = capAtV(p, 12);
    expect(rel(s.C, 8.854e-11)).toBeLessThan(1e-12);
    expect(rel(s.U, (s.Q * s.Q) / (2 * s.C))).toBeLessThan(1e-12);
    expect(rel(s.U, 0.5 * EPS0 * s.E ** 2 * p.A * p.d)).toBeLessThan(1e-12);
    expect(s.E).toBe(12000);
  });

  it("battery connected (constant V): inserting κ multiplies Q and U by κ, E unchanged", () => {
    const a = capAtV(p, 12);
    const b = capAtV({ ...p, kappa: 3 }, 12);
    expect(rel(b.Q, 3 * a.Q)).toBeLessThan(1e-12);
    expect(rel(b.U, 3 * a.U)).toBeLessThan(1e-12);
    expect(b.E).toBe(a.E);
  });

  it("disconnected (constant Q): inserting κ divides V, E, U by κ; doubling d doubles V and U", () => {
    const a = capAtV(p, 12);
    const b = capAtQ({ ...p, kappa: 3 }, a.Q);
    expect(rel(b.V, 4)).toBeLessThan(1e-12);
    expect(rel(b.E, a.E / 3)).toBeLessThan(1e-12);
    expect(rel(b.U, a.U / 3)).toBeLessThan(1e-12);
    const c = capAtQ({ ...p, d: 2e-3 }, a.Q);
    expect(rel(c.V, 24)).toBeLessThan(1e-12);
    expect(rel(c.U, 2 * a.U)).toBeLessThan(1e-12);
    expect(rel(c.E, a.E)).toBeLessThan(1e-12);
  });

  it("capacitance is linear in A and κ, inverse in d", () => {
    expect(rel(capacitance({ A: 0.02, d: 2e-3, kappa: 2 }), 2 * capacitance(p))).toBeLessThan(1e-12);
  });
});

describe("charged particles", () => {
  it("proton cyclotron radius and period match mv/(qB) and 2πm/(qB)", () => {
    const c = cyclotron(E_CHARGE, M_PROTON, 5e6, 0.5);
    expect(rel(c.r, (M_PROTON * 5e6) / (E_CHARGE * 0.5))).toBeLessThan(1e-12);
    expect(c.r).toBeCloseTo(0.1044, 3);
    expect(c.T).toBeCloseTo(1.312e-7, 9);
    expect(cyclotron(E_CHARGE, M_PROTON, 1e6, 0.5).T).toBe(c.T); // independent of v
    expect(c.sense).toBe(1);
    expect(cyclotron(-E_CHARGE, M_ELECTRON, 5e6, 1e-3).sense).toBe(-1);
  });

  it.each([
    ["proton", E_CHARGE, M_PROTON, 0.5],
    ["electron", -E_CHARGE, M_ELECTRON, 2e-3],
  ] as const)("Boris integration of a %s: diameter 2r, returns after T, speed conserved", (_n, q, m, B) => {
    for (const v of [2e6, 6e6]) {
      const c = cyclotron(q, m, v, B);
      const N = 2000;
      const dt = c.T / N;
      const path = pushParticle({ x: 0, y: 0, vx: v, vy: 0 }, q / m, () => ({ Ex: 0, Ey: 0, Bz: -B }), dt, N);
      const ys = path.map((p) => p.y);
      const span = Math.max(...ys) - Math.min(...ys);
      expect(rel(span, 2 * c.r)).toBeLessThan(1e-4);
      const end = path[path.length - 1]!;
      expect(Math.hypot(end.x, end.y) / c.r).toBeLessThan(1e-4);
      for (const p of path) expect(rel(Math.hypot(p.vx, p.vy), v)).toBeLessThan(1e-12);
      // + charge turns counterclockwise (toward +y), − charge clockwise (toward −y)
      expect(Math.sign(path[10]!.y)).toBe(c.sense);
    }
  });

  it("velocity selector: straight at v = E/B, deflected otherwise, independent of q and m", () => {
    const E = 1e5;
    const B = 0.1;
    const v0 = selectorSpeed(E, B);
    expect(v0).toBe(1e6);
    const fields = (): FieldsAt => ({ Ex: 0, Ey: -E, Bz: -B });
    const run = (q: number, m: number, v: number) => {
      const path = pushParticle({ x: 0, y: 0, vx: v, vy: 0 }, q / m, fields, 0.1 / v / 500, 500);
      return path[path.length - 1]!.y;
    };
    for (const [q, m] of [
      [E_CHARGE, M_PROTON],
      [2 * E_CHARGE, 4 * M_PROTON],
      [-E_CHARGE, M_PROTON],
    ] as const) {
      expect(Math.abs(run(q, m, v0))).toBeLessThan(1e-12);
      const fast = run(q, m, 1.3 * v0);
      const slow = run(q, m, 0.7 * v0);
      expect(Math.sign(fast)).toBe(Math.sign(q));
      expect(Math.sign(slow)).toBe(-Math.sign(q));
    }
  });
});

describe("fmtSI", () => {
  it("picks prefixes", () => {
    expect(fmtSI(8.854e-11, "F")).toBe("88.5 pF");
    expect(fmtSI(12000, "V/m")).toBe("12.0 kV/m");
    expect(fmtSI(0, "J")).toBe("0 J");
  });
});
