import { describe, expect, it } from "vitest";
import {
  LANDSCAPES,
  ROLLERS,
  G_EARTH,
  GM_EARTH,
  R_EARTH,
  allowedIntervals,
  bisect,
  cartPositions,
  circularSpeed,
  collide,
  collisionTime,
  distanceAt,
  equilibria,
  escapeSpeed,
  finishTime,
  integrateOrbit,
  keSplit,
  orbitElements,
  polygonArea,
  releasePoint,
  rollAccel,
  rootsIn,
  speedAfter,
  sweptWedges,
  totalEnergy,
  turningPoints,
  verletStep,
  type CollisionSetup,
  type Particle,
} from "@/widgets/dynamics";

describe("root finding", () => {
  it("bisects to sqrt 2", () => {
    expect(bisect((x) => x * x - 2, 0, 2)).toBeCloseTo(Math.SQRT2, 10);
  });
  it("finds every root of sin on [0.5, 10]", () => {
    const r = rootsIn(Math.sin, 0.5, 10);
    expect(r).toHaveLength(3);
    r.forEach((x, i) => expect(x).toBeCloseTo((i + 1) * Math.PI, 9));
  });
});

describe("energy landscapes", () => {
  it("spring: allowed region |x| <= sqrt(2E/k) with turning points there", () => {
    const L = LANDSCAPES.spring;
    const ivs = allowedIntervals(L.U, 2, L.xMin, L.xMax);
    expect(ivs).toHaveLength(1);
    const tp = turningPoints(ivs);
    expect(tp[0]).toBeCloseTo(-2, 9);
    expect(tp[1]).toBeCloseTo(2, 9);
  });

  it("energy above the plot range reaches the walls (no turning points)", () => {
    const L = LANDSCAPES.spring;
    const ivs = allowedIntervals(L.U, 10, L.xMin, L.xMax);
    expect(ivs).toEqual([{ from: L.xMin, to: L.xMax, leftTurn: false, rightTurn: false }]);
    expect(turningPoints(ivs)).toEqual([]);
  });

  it("equilibria are classified by the sign of U''", () => {
    const s = equilibria(LANDSCAPES.spring);
    expect(s).toHaveLength(1);
    expect(s[0]?.x).toBeCloseTo(0, 9);
    expect(s[0]?.stable).toBe(true);

    const m = equilibria(LANDSCAPES.molecule);
    expect(m).toHaveLength(1);
    expect(m[0]?.x).toBeCloseTo(Math.pow(2, 1 / 6), 9); // LJ minimum at 2^(1/6) sigma
    expect(m[0]?.U).toBeCloseTo(-1, 9); // depth epsilon
    expect(m[0]?.stable).toBe(true);

    const h = equilibria(LANDSCAPES.hill);
    expect(h.map((e) => e.stable)).toEqual([true, false, true]);
    h.forEach((e) => expect(LANDSCAPES.hill.dU(e.x)).toBeCloseTo(0, 9));

    expect(equilibria(LANDSCAPES.gravity)).toEqual([]);
  });

  it("derivatives match the potentials numerically", () => {
    for (const L of Object.values(LANDSCAPES)) {
      for (const f of [0.2, 0.5, 0.8]) {
        const x = L.xMin + f * (L.xMax - L.xMin);
        const h = 1e-5;
        expect(L.dU(x)).toBeCloseTo((L.U(x + h) - L.U(x - h)) / (2 * h), 4);
        expect(L.d2U(x)).toBeCloseTo((L.dU(x + h) - L.dU(x - h)) / (2 * h), 4);
      }
    }
  });

  it("velocity Verlet conserves energy and gives the spring period 2*pi*sqrt(m/k)", () => {
    const L = LANDSCAPES.spring;
    let p: Particle = { x: 2, v: 0 };
    const E0 = totalEnergy(L, p);
    const dt = 0.001;
    let maxErr = 0;
    let crossings: number[] = [];
    for (let i = 1; i <= 20000; i++) {
      const prev = p;
      p = verletStep(L, p, dt);
      maxErr = Math.max(maxErr, Math.abs(totalEnergy(L, p) - E0));
      if (prev.v < 0 && p.v >= 0) crossings.push(i * dt);
    }
    expect(maxErr).toBeLessThan(1e-5);
    crossings = crossings.slice(0, 2);
    expect((crossings[1] ?? 0) - (crossings[0] ?? 0)).toBeCloseTo(2 * Math.PI, 2);
  });

  it("energy stays bounded in the Lennard-Jones well and on the hill", () => {
    for (const key of ["molecule", "hill"] as const) {
      const L = LANDSCAPES[key];
      const x0 = releasePoint(L, L.E0, L.xMin + 0.1);
      expect(x0).not.toBeNull();
      let p: Particle = { x: x0 ?? 0, v: 0 };
      expect(totalEnergy(L, p)).toBeCloseTo(L.E0, 8);
      for (let i = 0; i < 20000; i++) p = verletStep(L, p, 0.0005);
      expect(Math.abs(totalEnergy(L, p) - L.E0)).toBeLessThan(1e-3);
    }
  });

  it("releasePoint returns null when no region is allowed", () => {
    expect(releasePoint(LANDSCAPES.molecule, -2, 1.2)).toBeNull();
  });
});

describe("1D collisions", () => {
  it("elastic collision matches the closed form", () => {
    const [m1, m2, u1, u2] = [2, 3, 4, -1];
    const r = collide(m1, m2, u1, u2, 1);
    expect(r.v1).toBeCloseTo(((m1 - m2) * u1 + 2 * m2 * u2) / (m1 + m2), 12);
    expect(r.v2).toBeCloseTo(((m2 - m1) * u2 + 2 * m1 * u1) / (m1 + m2), 12);
    expect(r.keLost).toBeCloseTo(0, 12);
  });

  it("equal masses swap velocities in an elastic collision", () => {
    const r = collide(1, 1, 3, 0, 1);
    expect(r.v1).toBeCloseTo(0, 12);
    expect(r.v2).toBeCloseTo(3, 12);
  });

  it("perfectly inelastic: common velocity and KE loss = 1/2 mu u_rel^2", () => {
    const [m1, m2, u1, u2] = [1.5, 0.5, 2, -2];
    const r = collide(m1, m2, u1, u2, 0);
    const vc = (m1 * u1 + m2 * u2) / (m1 + m2);
    expect(r.v1).toBeCloseTo(vc, 12);
    expect(r.v2).toBeCloseTo(vc, 12);
    const mu = (m1 * m2) / (m1 + m2);
    expect(r.keLost).toBeCloseTo(0.5 * mu * (u1 - u2) ** 2, 12);
  });

  it("momentum is conserved and KE lost = (1 - e^2) 1/2 mu u_rel^2 for any e", () => {
    for (const e of [0, 0.25, 0.6, 1]) {
      const r = collide(3, 1, 1, -2, e);
      expect(r.pAfter).toBeCloseTo(r.pBefore, 12);
      expect(r.v2 - r.v1).toBeCloseTo(-e * (-2 - 1), 12);
      expect(r.keLost).toBeCloseTo((1 - e * e) * 0.5 * 0.75 * 9, 12);
      expect(r.vcm).toBeCloseTo(r.pBefore / 4, 12);
    }
  });

  it("the center of mass moves uniformly through the collision", () => {
    const s: CollisionSetup = { m1: 2, m2: 1, u1: 2, u2: -1, e: 0.5, x1: 1, x2: 6, width: 1 };
    const tc = collisionTime(s);
    expect(tc).toBeCloseTo(4 / 3, 12);
    const vcm = collide(s.m1, s.m2, s.u1, s.u2, s.e).vcm;
    const x0 = cartPositions(s, 0).xcm;
    for (const t of [0.5, 1, 2, 3]) expect(cartPositions(s, t).xcm).toBeCloseTo(x0 + vcm * t, 12);
    expect(cartPositions(s, 1).collided).toBe(false);
    expect(cartPositions(s, 2).collided).toBe(true);
    expect(collisionTime({ ...s, u1: -1 })).toBeNull();
  });
});

describe("rolling race", () => {
  const th = Math.PI / 6;
  it("a = g sin(theta) / (1 + I/mr^2)", () => {
    expect(rollAccel(ROLLERS.block.k, th)).toBeCloseTo(G_EARTH / 2, 12);
    expect(rollAccel(ROLLERS.sphere.k, th)).toBeCloseTo((5 / 7) * G_EARTH * 0.5, 12);
    expect(rollAccel(ROLLERS.hoop.k, th)).toBeCloseTo(G_EARTH / 4, 12);
  });

  it("finish order: block, sphere, disk, hollow sphere, hoop (independent of angle and length)", () => {
    for (const [ang, L] of [[0.2, 1], [0.9, 5]] as const) {
      const order = (Object.keys(ROLLERS) as (keyof typeof ROLLERS)[]).sort((a, b) => finishTime(ROLLERS[a].k, ang, L) - finishTime(ROLLERS[b].k, ang, L));
      expect(order).toEqual(["block", "sphere", "disk", "shell", "hoop"]);
    }
  });

  it("distance reaches L exactly at the finish time", () => {
    const t = finishTime(0.5, th, 3);
    expect(distanceAt(0.5, th, 3, t)).toBeCloseTo(3, 10);
    expect(distanceAt(0.5, th, 3, t * 2)).toBe(3);
  });

  it("at the bottom trans + rot KE = m g L sin(theta), split 1 : k", () => {
    const m = 2;
    const L = 3;
    for (const { k } of Object.values(ROLLERS)) {
      const v = speedAfter(k, th, L);
      const ke = keSplit(k, m, v);
      expect(ke.trans + ke.rot).toBeCloseTo(m * G_EARTH * L * Math.sin(th), 10);
      expect(ke.rot).toBeCloseTo(k * ke.trans, 10);
    }
  });
});

describe("orbits", () => {
  const r0 = R_EARTH + 4e5;

  it("circular and escape speeds", () => {
    expect(circularSpeed(r0)).toBeCloseTo(Math.sqrt(GM_EARTH / r0), 8);
    expect(circularSpeed(r0)).toBeGreaterThan(7600);
    expect(circularSpeed(r0)).toBeLessThan(7700);
    expect(escapeSpeed(r0) / circularSpeed(r0)).toBeCloseTo(Math.SQRT2, 12);
  });

  it("circular launch: e = 0 and Kepler's third law period", () => {
    const el = orbitElements(r0, circularSpeed(r0));
    expect(el.bound).toBe(true);
    expect(el.e).toBeCloseTo(0, 12);
    expect(el.a).toBeCloseTo(r0, 3);
    expect(el.period).toBeCloseTo(2 * Math.PI * Math.sqrt(r0 ** 3 / GM_EARTH), 6);
    expect(el.period / 60).toBeGreaterThan(92); // ISS-like ~92.6 min
    expect(el.period / 60).toBeLessThan(93);
  });

  it("energy sign: bound below sqrt 2 v_circ, unbound above", () => {
    const vc = circularSpeed(r0);
    expect(orbitElements(r0, 1.4 * vc).bound).toBe(true);
    expect(orbitElements(r0, 1.45 * vc).bound).toBe(false);
    expect(orbitElements(r0, 1.45 * vc).period).toBe(Infinity);
  });

  it("integrated ellipse matches perigee, apogee, energy and period", () => {
    const v0 = 1.2 * circularSpeed(r0);
    const el = orbitElements(r0, v0);
    expect(el.rPeri).toBeCloseTo(r0, 3);
    expect(el.rApo).toBeCloseTo(el.a * (1 + el.e), 0);
    const path = integrateOrbit(r0, v0, { tEnd: el.period, rSurface: R_EARTH });
    expect(path.hit).toBe(false);
    const rs = path.x.map((x, i) => Math.hypot(x, path.y[i] ?? 0));
    expect(Math.max(...rs) / el.rApo).toBeCloseTo(1, 4);
    expect(Math.min(...rs) / el.rPeri).toBeCloseTo(1, 6);
    const n = path.x.length - 1;
    // Back at the start after one Kepler period.
    expect(Math.hypot((path.x[n] ?? 0) - r0, path.y[n] ?? 0) / r0).toBeLessThan(1e-4);
  });

  it("slow launch hits the planet", () => {
    const path = integrateOrbit(r0, 0.5 * circularSpeed(r0), { tEnd: 1e5, rSurface: R_EARTH });
    expect(path.hit).toBe(true);
    const n = path.x.length - 1;
    expect(Math.hypot(path.x[n] ?? 0, path.y[n] ?? 0) / R_EARTH).toBeCloseTo(1, 3);
  });

  it("Kepler's second law: equal-time wedges have equal areas", () => {
    const v0 = 1.3 * circularSpeed(r0);
    const el = orbitElements(r0, v0);
    const path = integrateOrbit(r0, v0, { tEnd: el.period });
    const areas = sweptWedges(path, el.period, 8, 200).map(polygonArea);
    const mean = areas.reduce((a, b) => a + b, 0) / areas.length;
    areas.forEach((A) => expect(A / mean).toBeCloseTo(1, 3));
    // Total equals the ellipse area pi a b.
    const b = el.a * Math.sqrt(1 - el.e * el.e);
    expect((mean * 8) / (Math.PI * el.a * b)).toBeCloseTo(1, 3);
  });

  it("polygonArea of a unit square", () => {
    expect(polygonArea([[0, 0], [1, 0], [1, 1], [0, 1]])).toBe(1);
  });
});
