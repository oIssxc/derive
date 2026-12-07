import { describe, expect, it } from "vitest";
import {
  agm,
  beatEnvelope,
  beatFrequency,
  dampingRegime,
  dopplerFrequency,
  drivenAmplitude,
  drivenPhase,
  ellipticK,
  freeResponse,
  harmonicFrequency,
  machAngle,
  numericalPeriod,
  pendulumEnergy,
  pendulumPeriod,
  resonanceOmega,
  simulatePendulum,
  simulateSpring,
  smallAnglePeriod,
  springPeriod,
  standingAntinodes,
  standingNodes,
  standingWave,
  travelingWave,
  venturi,
  venturiFlowFromDrop,
  waveSpeed,
  wavefronts,
  type SpringParams,
} from "@/widgets/waves";

describe("mass on a spring", () => {
  it("period is 2π√(m/k) and the free solution is A cos(ω0 t)", () => {
    expect(springPeriod(1, 4)).toBeCloseTo(Math.PI, 12);
    const x = freeResponse(2, 8, 0, 0.5, 0);
    for (const t of [0, 0.3, 1.7, 5]) expect(x(t)).toBeCloseTo(0.5 * Math.cos(2 * t), 12);
  });

  it("classifies damping from b² vs 4mk", () => {
    expect(dampingRegime(1, 4, 0)).toBe("undamped");
    expect(dampingRegime(1, 4, 1)).toBe("underdamped");
    expect(dampingRegime(1, 4, 4)).toBe("critical");
    expect(dampingRegime(1, 4, 6)).toBe("overdamped");
  });

  it("closed-form damped solutions match RK4 in all three regimes and satisfy the initial conditions", () => {
    for (const b of [0.6, 4, 7]) {
      const p: SpringParams = { m: 1, k: 4, b, F0: 0, wd: 0 };
      const x = freeResponse(p.m, p.k, p.b, 1, 0.5);
      expect(x(0)).toBeCloseTo(1, 12);
      expect((x(1e-6) - x(-1e-6)) / 2e-6).toBeCloseTo(0.5, 5);
      const sim = simulateSpring(p, 1, 0.5, 6, 6000);
      for (const [t, xs] of sim.filter((_, i) => i % 500 === 0)) expect(xs).toBeCloseTo(x(t), 8);
    }
  });

  it("underdamped motion stays inside the e^{-bt/2m} envelope", () => {
    const x = freeResponse(1, 9, 0.8, 1, 0);
    const env = (t: number) => Math.hypot(1, 0.4 / Math.sqrt(9 - 0.16)) * Math.exp(-0.4 * t);
    for (let t = 0; t < 10; t += 0.01) expect(Math.abs(x(t))).toBeLessThanOrEqual(env(t) + 1e-12);
  });

  it("driven: amplitude peaks at √(ω0² − b²/2m²), phase lag is π/2 at ω0, and RK4 settles to the formula", () => {
    const p: SpringParams = { m: 1, k: 4, b: 0.5, F0: 1, wd: 2 };
    const wr = resonanceOmega(p.m, p.k, p.b);
    expect(wr).toBeCloseTo(Math.sqrt(4 - 0.125), 12);
    let best = 0;
    let bestW = 0;
    for (let w = 0.01; w < 5; w += 0.0005) {
      const A = drivenAmplitude(p, w);
      if (A > best) [best, bestW] = [A, w];
    }
    expect(bestW).toBeCloseTo(wr, 3);
    expect(drivenPhase(p, 2)).toBeCloseTo(Math.PI / 2, 12);
    expect(drivenPhase(p, 0.01)).toBeLessThan(0.01);
    expect(drivenPhase(p, 200)).toBeGreaterThan(Math.PI - 0.01);
    expect(drivenAmplitude(p, 2)).toBeCloseTo(1 / (0.5 * 2), 12); // F0/(b ω0) at ω0

    const q: SpringParams = { ...p, wd: 1.3 };
    const sim = simulateSpring(q, 0, 0, 80, 40000);
    const late = sim.filter(([t]) => t > 60).map(([, x]) => Math.abs(x));
    expect(Math.max(...late)).toBeCloseTo(drivenAmplitude(q), 3);
  });

  it("RK4 conserves energy for the undamped spring", () => {
    const p: SpringParams = { m: 2, k: 5, b: 0, F0: 0, wd: 0 };
    const sim = simulateSpring(p, 1, 0, 50, 20000);
    const E = ([, x, v]: [number, number, number]) => 0.5 * p.m * v * v + 0.5 * p.k * x * x;
    const E0 = E(sim[0]!);
    for (const s of sim) expect(Math.abs(E(s) - E0) / E0).toBeLessThan(1e-8);
  });
});

describe("pendulum", () => {
  it("AGM and K(k): known values", () => {
    expect(agm(1, Math.SQRT2)).toBeCloseTo(1.198140234735592, 12); // Gauss's constant relation
    expect(ellipticK(0)).toBeCloseTo(Math.PI / 2, 14);
    // K(1/√2) = Γ(1/4)² / (4√π)
    expect(ellipticK(Math.SQRT1_2)).toBeCloseTo(1.854074677301372, 12);
  });

  it("exact period: equals 2π√(L/g) for small angles and is 18.03 % longer at 90°", () => {
    expect(pendulumPeriod(1, 1e-6) / smallAnglePeriod(1)).toBeCloseTo(1, 10);
    expect(pendulumPeriod(2, Math.PI / 2) / smallAnglePeriod(2)).toBeCloseTo(1.18034060, 7);
    // Series: T ≈ T0 (1 + θ0²/16 + 11θ0⁴/3072) for moderate angles
    const th = 0.3;
    expect(pendulumPeriod(1, th) / smallAnglePeriod(1)).toBeCloseTo(1 + th ** 2 / 16 + (11 * th ** 4) / 3072, 6);
  });

  it("RK4 period agrees with the elliptic-integral period up to 170°", () => {
    for (const deg of [10, 60, 120, 170]) {
      const th = (deg * Math.PI) / 180;
      expect(numericalPeriod(1.5, th) / pendulumPeriod(1.5, th)).toBeCloseTo(1, 6);
    }
  });

  it("RK4 conserves energy for a large-amplitude swing", () => {
    const L = 1;
    const sim = simulatePendulum(L, (150 * Math.PI) / 180, 20, 20000);
    const E0 = pendulumEnergy(L, sim[0]![1], 0);
    for (const [, th, w] of sim) expect(Math.abs(pendulumEnergy(L, th, w) - E0) / E0).toBeLessThan(1e-6);
  });
});

describe("waves", () => {
  it("a traveling wave keeps its shape and moves at v = fλ", () => {
    const y = travelingWave(0.3, 2, 1.5);
    const v = waveSpeed(1.5, 2);
    expect(v).toBe(3);
    for (const [x, t, dt] of [[0.1, 0, 0.2], [1.7, 0.4, 1.1]] as const) expect(y(x + v * dt, t + dt)).toBeCloseTo(y(x, t), 12);
    // Temporal period 1/f, spatial period λ
    expect(y(0.4, 0.2 + 1 / 1.5)).toBeCloseTo(y(0.4, 0.2), 12);
    expect(y(0.4 + 2, 0.2)).toBeCloseTo(y(0.4, 0.2), 12);
  });

  it("standing waves: f_n = nv/2L, zero at the nodes for all t, full amplitude at antinodes", () => {
    expect(harmonicFrequency(3, 120, 2)).toBe(90);
    const n = 4;
    const L = 2;
    const y = standingWave(0.5, n, L, 10);
    const nodes = standingNodes(n, L);
    expect(nodes).toHaveLength(5);
    expect(nodes[0]).toBe(0);
    expect(nodes[4]).toBe(L);
    for (const x of nodes) for (const t of [0, 0.13, 0.71]) expect(y(x, t)).toBeCloseTo(0, 12);
    for (const x of standingAntinodes(n, L)) expect(Math.abs(y(x, 0))).toBeCloseTo(1, 12);
  });

  it("superposition of close frequencies beats at |f1 − f2| inside the envelope", () => {
    expect(beatFrequency(10, 11.5)).toBe(1.5);
    const [A, f1, f2, phi] = [1, 10, 11, 0.7];
    const env = beatEnvelope(A, f1, f2, phi);
    for (let t = 0; t < 3; t += 0.001) {
      const s = A * Math.sin(2 * Math.PI * f1 * t) + A * Math.sin(2 * Math.PI * f2 * t + phi);
      expect(Math.abs(s)).toBeLessThanOrEqual(env(t) + 1e-12);
    }
    expect(env(1 / beatFrequency(f1, f2) + 0.2)).toBeCloseTo(env(0.2), 12);
  });
});

describe("Doppler", () => {
  it("f' = f v/(v ∓ vs), with no sound ahead at or above Mach 1", () => {
    expect(dopplerFrequency(440, 340, 34, "ahead")).toBeCloseTo(440 * (340 / 306), 10);
    expect(dopplerFrequency(440, 340, 34, "behind")).toBeCloseTo(400, 10);
    expect(dopplerFrequency(440, 340, 0, "ahead")).toBe(440);
    expect(dopplerFrequency(440, 340, 400, "ahead")).toBeNull();
    expect(dopplerFrequency(440, 340, 680, "behind")).toBeCloseTo(440 / 3, 10);
  });

  it("wavefront spacing ahead is (v − vs)T, which reproduces the formula", () => {
    const [v, vs, T] = [340, 100, 0.01];
    const fronts = wavefronts(1, 0, vs, v, T);
    const a = fronts[2]!; // older (bigger)
    const b = fronts[1]!;
    const gapAhead = a.cx + a.r - (b.cx + b.r);
    const gapBehind = b.cx - b.r - (a.cx - a.r);
    expect(gapAhead).toBeCloseTo((v - vs) * T, 10);
    expect(v / gapAhead).toBeCloseTo(dopplerFrequency(1 / T, v, vs, "ahead")!, 8);
    expect(v / gapBehind).toBeCloseTo(dopplerFrequency(1 / T, v, vs, "behind")!, 8);
  });

  it("Mach cone half-angle sin θ = v/vs, tangent to every front", () => {
    expect(machAngle(340, 300)).toBeNull();
    const th = machAngle(340, 680)!;
    expect(th).toBeCloseTo(Math.PI / 6, 12);
    const t = 1;
    const tip = 680 * t;
    for (const f of wavefronts(t, 0, 680, 340, 0.05)) {
      // distance from front centre to the cone line equals the front radius
      expect((tip - f.cx) * Math.sin(th)).toBeCloseTo(f.r, 8);
    }
  });
});

describe("Venturi tube", () => {
  it("continuity and Bernoulli", () => {
    const r = venturi(0.02, 0.01, 0.004, 1000);
    expect(r.v1 * 0.01).toBeCloseTo(0.02, 12);
    expect(r.v2 * 0.004).toBeCloseTo(0.02, 12);
    expect(r.v1).toBeCloseTo(2, 12);
    expect(r.v2).toBeCloseTo(5, 12);
    expect(r.dP).toBeCloseTo(0.5 * 1000 * (25 - 4), 9);
    expect(r.dh).toBeCloseTo(10500 / (1000 * 9.81), 12);
  });

  it("the venturi meter equation recovers Q from the pressure drop", () => {
    const r = venturi(0.035, 0.02, 0.005, 850);
    expect(venturiFlowFromDrop(r.dP, 0.02, 0.005, 850)).toBeCloseTo(0.035, 12);
  });

  it("no constriction, no pressure drop", () => {
    expect(venturi(0.01, 0.01, 0.01, 1000).dP).toBe(0);
  });
});
