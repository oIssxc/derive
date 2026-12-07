import { describe, expect, it } from "vitest";
import {
  DEFAULT_MOTION,
  G,
  angleBetweenDeg,
  angleDeg,
  bankedCurve,
  bankedForces,
  brakingStop,
  dot,
  dragTrajectory,
  fallRK4,
  incline,
  levelRange,
  linearDrag,
  loop,
  mag,
  makeMotion,
  quadraticDrag,
  simpson,
  trajAt,
  trajSummary,
  uniformCircle,
  vacuumProjectile,
  vadd,
  vsub,
  type MotionPreset,
} from "@/widgets/mechanics";

const deriv = (f: (t: number) => number, t: number, h = 1e-5) => (f(t + h) - f(t - h)) / (2 * h);

describe("1D kinematics presets", () => {
  const presets: MotionPreset[] = ["constant", "brake", "oscillate", "jerk"];

  it.each(presets)("%s: v = dx/dt and a = dv/dt", (p) => {
    const m = makeMotion(p, DEFAULT_MOTION[p]);
    for (const t of [0.4, 1.3, 2.2, 4.1, 5.5]) {
      expect(deriv(m.x, t)).toBeCloseTo(m.v(t), 5);
      expect(deriv(m.v, t)).toBeCloseTo(m.a(t), 5);
    }
  });

  it.each(presets)("%s: area under v(t) from 0 to t equals the displacement", (p) => {
    const m = makeMotion(p, DEFAULT_MOTION[p]);
    for (const t of [1, 2.5, 6]) {
      expect(simpson(m.v, 0, t, 2000)).toBeCloseTo(m.x(t) - m.x(0), 4);
    }
  });

  it("constant acceleration satisfies v² = v0² + 2aΔx", () => {
    const m = makeMotion("constant", { ...DEFAULT_MOTION.constant, v0: 3, a: 2 });
    const t = 2.7;
    expect(m.v(t) ** 2).toBeCloseTo(9 + 2 * 2 * m.x(t), 10);
  });

  it("braking car stops at v0/d after v0²/2d and stays stopped", () => {
    const m = makeMotion("brake", { ...DEFAULT_MOTION.brake, v0: 12, a: -4 });
    const s = brakingStop(12, 4);
    expect(s.time).toBe(3);
    expect(s.distance).toBe(18);
    expect(m.v(3)).toBe(0);
    expect(m.x(5)).toBe(18);
    expect(m.a(5)).toBe(0);
  });

  it("oscillation has a = −ω² x", () => {
    const m = makeMotion("oscillate", { ...DEFAULT_MOTION.oscillate, A: 2, omega: 1.5 });
    for (const t of [0.3, 1.7, 3.9]) expect(m.a(t)).toBeCloseTo(-2.25 * m.x(t), 12);
  });
});

describe("vectors", () => {
  it("adds, subtracts, and measures", () => {
    expect(vadd([3, 4], [1, -2])).toEqual([4, 2]);
    expect(vsub([3, 4], [1, -2])).toEqual([2, 6]);
    expect(mag([3, 4])).toBe(5);
    expect(angleDeg([0, -2])).toBeCloseTo(270, 12);
    expect(angleDeg([-1, 1])).toBeCloseTo(135, 12);
  });

  it("dot product equals |A||B| cos θ", () => {
    const A: [number, number] = [2, 1];
    const B: [number, number] = [-1, 3];
    const th = (angleBetweenDeg(A, B) * Math.PI) / 180;
    expect(dot(A, B)).toBeCloseTo(mag(A) * mag(B) * Math.cos(th), 12);
    expect(angleBetweenDeg([1, 0], [0, 5])).toBeCloseTo(90, 12);
    expect(angleBetweenDeg([1, 1], [-2, -2])).toBeCloseTo(180, 6);
  });
});

describe("projectiles", () => {
  it("vacuum range from ground level matches R = v² sin 2θ / g", () => {
    for (const th of [15, 30, 45, 60, 75]) {
      const p = vacuumProjectile({ v0: 20, angleDeg: th, h0: 0 });
      expect(p.range).toBeCloseTo(levelRange(20, th), 10);
      expect(p.tFlight).toBeCloseTo((2 * 20 * Math.sin((th * Math.PI) / 180)) / G, 10);
      expect(p.maxHeight).toBeCloseTo((20 * Math.sin((th * Math.PI) / 180)) ** 2 / (2 * G), 10);
    }
    expect(levelRange(20, 45)).toBeGreaterThan(levelRange(20, 44));
  });

  it("launch from a height lands where y = 0", () => {
    const p = vacuumProjectile({ v0: 12, angleDeg: 20, h0: 8 });
    expect(p.pos(p.tFlight)[1]).toBeCloseTo(0, 10);
  });

  it("RK4 with k = 0 reproduces the vacuum parabola and conserves energy", () => {
    const L = { v0: 25, angleDeg: 40, h0: 3 };
    const pts = dragTrajectory(L, 0, 0.002);
    const s = trajSummary(pts);
    const vac = vacuumProjectile(L);
    expect(s.range).toBeCloseTo(vac.range, 3);
    expect(s.tFlight).toBeCloseTo(vac.tFlight, 3);
    expect(s.maxHeight).toBeCloseTo(vac.maxHeight, 3);
    const E = (p: { y: number; vx: number; vy: number }) => 0.5 * (p.vx ** 2 + p.vy ** 2) + G * p.y;
    const E0 = E(pts[0]!);
    for (const p of pts.filter((_, i) => i % 50 === 0)) expect(E(p)).toBeCloseTo(E0, 8);
    const mid = trajAt(pts, 1.2);
    expect(mid.x).toBeCloseTo(vac.pos(1.2)[0], 4);
    expect(mid.y).toBeCloseTo(vac.pos(1.2)[1], 4);
  });

  it("quadratic drag shortens the range and steadily removes mechanical energy", () => {
    const L = { v0: 30, angleDeg: 45, h0: 0 };
    const vac = vacuumProjectile(L);
    const pts = dragTrajectory(L, 0.02);
    expect(trajSummary(pts).range).toBeLessThan(vac.range);
    expect(trajSummary(pts).maxHeight).toBeLessThan(vac.maxHeight);
    const E = pts.map((p) => 0.5 * (p.vx ** 2 + p.vy ** 2) + G * p.y);
    for (let i = 1; i < E.length; i++) expect(E[i]!).toBeLessThanOrEqual(E[i - 1]! + 1e-9);
  });
});

describe("incline", () => {
  it("critical angle satisfies tan θc = μs", () => {
    expect(Math.tan((incline({ angleDeg: 10, m: 1, muS: 0.5, muK: 0.3, F: 0 }).criticalDeg * Math.PI) / 180)).toBeCloseTo(0.5, 12);
  });

  it("stays at rest just below θc and slides with a = g(sin θ − μk cos θ) above it", () => {
    const thc = (Math.atan(0.5) * 180) / Math.PI;
    const below = incline({ angleDeg: thc - 0.5, m: 2, muS: 0.5, muK: 0.3, F: 0 });
    expect(below.state).toBe("rest");
    expect(below.a).toBe(0);
    expect(below.friction).toBeCloseTo(below.Wpar, 12);
    const th = 35;
    const above = incline({ angleDeg: th, m: 2, muS: 0.5, muK: 0.3, F: 0 });
    const r = (th * Math.PI) / 180;
    expect(above.state).toBe("slides down");
    expect(above.a).toBeCloseTo(-G * (Math.sin(r) - 0.3 * Math.cos(r)), 12);
  });

  it("frictionless: a = −g sin θ, N = mg cos θ", () => {
    const res = incline({ angleDeg: 30, m: 4, muS: 0, muK: 0, F: 0 });
    expect(res.a).toBeCloseTo(-G / 2, 12);
    expect(res.N).toBeCloseTo(4 * G * Math.cos(Math.PI / 6), 12);
  });

  it("a large push up the slope makes it slide up with kinetic friction pointing down", () => {
    const res = incline({ angleDeg: 20, m: 2, muS: 0.4, muK: 0.3, F: 40 });
    const r = (20 * Math.PI) / 180;
    expect(res.state).toBe("slides up");
    expect(res.friction).toBeLessThan(0);
    expect(res.a).toBeCloseTo((40 - 2 * G * Math.sin(r) - 0.3 * 2 * G * Math.cos(r)) / 2, 12);
  });
});

describe("circular motion", () => {
  it("uniform: a_c = v²/r and T = 2πr/v", () => {
    const u = uniformCircle(2, 4);
    expect(u.ac).toBe(8);
    expect(u.period).toBeCloseTo(Math.PI, 12);
    expect(u.omega).toBe(2);
  });

  it("banked curve without friction: v_min = v_max = design speed √(r g tan θ)", () => {
    const b = bankedCurve(50, 20, 0);
    const d = Math.sqrt(50 * G * Math.tan((20 * Math.PI) / 180));
    expect(b.design).toBeCloseTo(d, 12);
    expect(b.vMin).toBeCloseTo(d, 12);
    expect(b.vMax).toBeCloseTo(d, 12);
  });

  it("banked curve with friction widens the range around the design speed", () => {
    const b = bankedCurve(50, 20, 0.3);
    expect(b.vMin).toBeLessThan(b.design);
    expect(b.vMax).toBeGreaterThan(b.design);
    // flat curve: v_max = √(μ g r), v_min = 0
    const flat = bankedCurve(40, 0, 0.5);
    expect(flat.vMin).toBe(0);
    expect(flat.vMax).toBeCloseTo(Math.sqrt(0.5 * G * 40), 12);
    expect(bankedCurve(40, 70, 0.5).vMax).toBe(Infinity);
  });

  it("banked forces: no friction needed at the design speed, and the limits are where |f| = μs N", () => {
    const r = 50;
    const th = 20;
    const mu = 0.3;
    const b = bankedCurve(r, th, mu);
    expect(bankedForces(r, th, b.design, 1000, mu).f).toBeCloseTo(0, 8);
    for (const v of [b.vMin, b.vMax]) {
      const F = bankedForces(r, th, v, 1000, mu);
      expect(Math.abs(F.f)).toBeCloseTo(mu * F.N, 6);
    }
    expect(bankedForces(r, th, b.vMax * 1.05, 1000, mu).holds).toBe(false);
    expect(bankedForces(r, th, b.vMin * 0.95, 1000, mu).holds).toBe(false);
    expect(bankedForces(r, th, (b.vMin + b.vMax) / 2, 1000, mu).holds).toBe(true);
    // N·cosθ − f·sinθ = mg (vertical balance)
    const F = bankedForces(r, th, 12, 1000, mu);
    const rr = (th * Math.PI) / 180;
    expect(F.N * Math.cos(rr) - F.f * Math.sin(rr)).toBeCloseTo(1000 * G, 6);
  });

  it("loop: N_top = 0 at v_top = √(gr), and N_bottom − N_top = 6mg", () => {
    const r = 5;
    const m = 70;
    const crit = loop(r, Math.sqrt(G * r), m);
    expect(crit.Ntop).toBeCloseTo(0, 9);
    expect(crit.vBottom).toBeCloseTo(Math.sqrt(5 * G * r), 12);
    for (const vt of [7, 10, 14]) {
      const l = loop(r, vt, m);
      expect(l.Nbottom - l.Ntop).toBeCloseTo(6 * m * G, 8);
    }
  });
});

describe("falling with drag", () => {
  const m = 2;

  it("linear drag: closed form v_T(1 − e^{−t/τ}) matches RK4", () => {
    const b = 0.8;
    const L = linearDrag(m, b);
    expect(L.vT).toBeCloseTo((m * G) / b, 12);
    expect(L.tau).toBe(m / b);
    const pts = fallRK4((v) => b * v, m, 20, 400);
    for (const [t, v] of pts.filter((_, i) => i % 40 === 0)) expect(v).toBeCloseTo(L.v(t), 7);
    expect(L.v(L.tau) / L.vT).toBeCloseTo(1 - Math.exp(-1), 12);
  });

  it("quadratic drag: closed form v_T tanh(g t / v_T) matches RK4", () => {
    const c = 0.05;
    const Q = quadraticDrag(m, c);
    expect(Q.vT).toBeCloseTo(Math.sqrt((m * G) / c), 12);
    const pts = fallRK4((v) => c * v * Math.abs(v), m, 20, 400);
    for (const [t, v] of pts.filter((_, i) => i % 40 === 0)) expect(v).toBeCloseTo(Q.v(t), 6);
  });

  it("both approach their terminal speed, and early on fall like g t", () => {
    const L = linearDrag(m, 0.8);
    const Q = quadraticDrag(m, 0.05);
    expect(L.v(200)).toBeCloseTo(L.vT, 8);
    expect(Q.v(200)).toBeCloseTo(Q.vT, 8);
    expect(L.v(1e-4) / 1e-4).toBeCloseTo(G, 2);
    expect(Q.v(1e-4) / 1e-4).toBeCloseTo(G, 2);
  });
});
