import { describe, expect, it } from "vitest";
import {
  MU0,
  biotSavart,
  classifyRLC,
  criticalResistance,
  dipoleAxisField,
  faradayState,
  fluxAt,
  halfPowerFrequencies,
  idealSolenoidField,
  loopAxisField,
  motionalEmf,
  ONE_TAU_FRACTION,
  qualityFactor,
  rcCharge,
  rcChargeCurrent,
  rcDischarge,
  resonantFrequency,
  rk4Vec,
  rlcNatural,
  rlCurrent,
  seriesAC,
  si,
  solenoidAxisField,
  wireField,
  type FaradayParams,
  type Vec3,
} from "@/widgets/circuits";

const rel = (a: number, b: number) => Math.abs(a - b) / Math.abs(b);

/** Circle of radius R in the plane x = x0 (axis along x), counterclockwise seen from +x. */
function ring(R: number, x0: number, n: number): Vec3[] {
  const pts: Vec3[] = [];
  for (let k = 0; k <= n; k++) {
    const a = (2 * Math.PI * k) / n;
    pts.push([x0, R * Math.cos(a), R * Math.sin(a)]);
  }
  return pts;
}

describe("magnetic fields vs numerical Biot-Savart", () => {
  it("long straight wire: B = mu0 I / (2 pi r), circling the wire", () => {
    const I = 5;
    const r = 0.05;
    // Wire along z from -50 m to 50 m, points spaced uniformly in angle seen from the field point.
    const pts: Vec3[] = [];
    const n = 4000;
    const u = Math.atan(50 / r);
    for (let k = 0; k <= n; k++) pts.push([0, 0, r * Math.tan(-u + (2 * u * k) / n)]);
    const B = biotSavart(pts, I, [r, 0, 0]);
    // Current in +z, field point on +x: the field points in +y (right-hand rule).
    expect(B[0]).toBeCloseTo(0, 12);
    expect(B[2]).toBeCloseTo(0, 12);
    expect(rel(B[1], wireField(I, r))).toBeLessThan(1e-4);
    expect(wireField(1, 1)).toBeCloseTo(2e-7, 15);
  });

  it("circular loop: on-axis field and dipole far field", () => {
    const I = 2;
    const R = 0.1;
    const loop = ring(R, 0, 2000);
    for (const x of [0, 0.03, 0.1, 0.25, -0.15]) {
      const B = biotSavart(loop, I, [x, 0, 0]);
      expect(rel(B[0], loopAxisField(I, R, x))).toBeLessThan(1e-4);
      expect(Math.abs(B[1]) + Math.abs(B[2])).toBeLessThan(1e-9 * Math.abs(B[0]) + 1e-15);
    }
    expect(loopAxisField(I, R, 0)).toBeCloseTo((MU0 * I) / (2 * R), 15);
    // Far away the loop looks like a dipole.
    expect(rel(loopAxisField(I, R, 3), dipoleAxisField(I, R, 3))).toBeLessThan(2e-3);
    expect(rel(loopAxisField(I, R, 0.2), dipoleAxisField(I, R, 0.2))).toBeGreaterThan(0.1);
  });

  it("finite solenoid: exact axial formula matches a numerical helix, approaches mu0 n I", () => {
    const N = 200;
    const L = 0.2;
    const R = 0.02;
    const I = 1.5;
    const pts: Vec3[] = [];
    const per = 80;
    for (let k = 0; k <= N * per; k++) {
      const a = (2 * Math.PI * k) / per;
      pts.push([-L / 2 + (L * k) / (N * per), R * Math.cos(a), R * Math.sin(a)]);
    }
    for (const x of [0, 0.05, 0.1, 0.15, -0.12]) {
      const Bn = biotSavart(pts, I, [x, 0, 0])[0];
      expect(rel(Bn, solenoidAxisField(N, L, R, I, x))).toBeLessThan(5e-3);
    }
    // Long solenoid: centre ~ mu0 n I, ends ~ half.
    const ideal = idealSolenoidField(1000, 1, 2);
    expect(rel(solenoidAxisField(1000, 1, 0.01, 2, 0), ideal)).toBeLessThan(1e-3);
    expect(rel(solenoidAxisField(1000, 1, 0.01, 2, 0.5), ideal / 2)).toBeLessThan(1e-3);
    // A single short "solenoid" reduces to N loops stacked: compare with the loop formula as L -> 0.
    expect(rel(solenoidAxisField(10, 1e-6, 0.1, 1, 0.05), 10 * loopAxisField(1, 0.1, 0.05))).toBeLessThan(1e-6);
  });
});

describe("Faraday loop", () => {
  const p: FaradayParams = { B: 0.5, D: 0.4, w: 0.2, l: 0.1, R: 2, v: 0.5, x0: -0.1 };

  it("EMF magnitude is B l v while entering and leaving, zero when fully inside", () => {
    const enter = faradayState(p, 0.4); // x = 0.1
    expect(enter.phase).toBe("entering");
    expect(Math.abs(enter.emf)).toBeCloseTo(motionalEmf(0.5, 0.1, 0.5), 12);
    expect(enter.direction).toBe("ccw"); // flux into the page increases: induced field points out
    expect(enter.current).toBeCloseTo(enter.emf / p.R, 12);
    expect(enter.force).toBeCloseTo(-((p.B * p.l) ** 2 * p.v) / p.R, 12);
    expect(enter.power).toBeCloseTo(-enter.force * p.v, 12);
    const mid = faradayState(p, 0.9); // x = 0.35, trailing at 0.15
    expect(mid.phase).toBe("inside");
    expect(mid.emf).toBe(0);
    expect(mid.force).toBe(0);
    const leave = faradayState(p, 1.3); // x = 0.55, trailing at 0.35
    expect(leave.phase).toBe("leaving");
    expect(leave.emf).toBeCloseTo(motionalEmf(0.5, 0.1, 0.5), 12);
    expect(leave.direction).toBe("cw");
    expect(leave.force).toBeLessThan(0);
    expect(faradayState(p, 0).phase).toBe("before");
    expect(faradayState(p, 2).phase).toBe("after");
  });

  it("EMF equals the numerical -dPhi/dt everywhere away from the corners", () => {
    const h = 1e-6;
    for (let t = 0.03; t < 1.8; t += 0.07) {
      const x = p.x0 + p.v * t;
      const corners = [0, p.D, p.w, p.D + p.w];
      if (corners.some((c) => Math.abs(x - c) < 1e-3)) continue;
      const dPhi = (fluxAt(p, p.x0 + p.v * (t + h)) - fluxAt(p, p.x0 + p.v * (t - h))) / (2 * h);
      expect(faradayState(p, t).emf).toBeCloseTo(-dPhi, 8);
    }
  });

  it("a loop wider than the field region spans it with constant flux", () => {
    const q = { ...p, w: 0.6 };
    const s = faradayState(q, 1.2); // x = 0.5 > D, trailing at -0.1
    expect(s.phase).toBe("spanning");
    expect(s.flux).toBeCloseTo(q.B * q.l * q.D, 12);
    expect(s.emf).toBe(0);
  });
});

describe("RC, RL, LC and RLC transients", () => {
  it("RC charge and discharge match RK4, 63% after one tau", () => {
    const V0 = 9;
    const R = 2000;
    const C = 50e-6;
    const tau = R * C;
    const charge = rk4Vec((_, [q = 0]) => [(V0 - q / C) / R], [0], 0, 5 * tau, 2000);
    for (const { t, y } of charge.filter((_, k) => k % 200 === 0)) {
      expect((y[0] ?? 0) / C).toBeCloseTo(rcCharge(V0, R, C, t), 8);
    }
    const dis = rk4Vec((_, [q = 0]) => [-q / (R * C)], [C * V0], 0, 5 * tau, 2000);
    for (const { t, y } of dis.filter((_, k) => k % 200 === 0)) {
      expect((y[0] ?? 0) / C).toBeCloseTo(rcDischarge(V0, R, C, t), 8);
    }
    expect(rcCharge(V0, R, C, tau) / V0).toBeCloseTo(ONE_TAU_FRACTION, 12);
    expect(ONE_TAU_FRACTION).toBeCloseTo(0.632, 3);
    expect(rcChargeCurrent(V0, R, C, 0)).toBeCloseTo(V0 / R, 12);
  });

  it("RL current rise matches RK4", () => {
    const V0 = 12;
    const R = 100;
    const L = 0.05;
    const sol = rk4Vec((_, [i = 0]) => [(V0 - R * i) / L], [0], 0, (5 * L) / R, 2000);
    for (const { t, y } of sol.filter((_, k) => k % 250 === 0)) {
      expect(y[0] ?? 0).toBeCloseTo(rlCurrent(V0, R, L, t), 9);
    }
    expect(rlCurrent(V0, R, L, L / R) / (V0 / R)).toBeCloseTo(ONE_TAU_FRACTION, 12);
  });

  it("classifies by R vs 2 sqrt(L/C)", () => {
    const L = 0.01;
    const C = 1e-6;
    const Rc = criticalResistance(L, C);
    expect(Rc).toBeCloseTo(200, 9);
    expect(classifyRLC(0, L, C)).toBe("undamped");
    expect(classifyRLC(100, L, C)).toBe("underdamped");
    expect(classifyRLC(199.9, L, C)).toBe("underdamped");
    expect(classifyRLC(200, L, C)).toBe("critical");
    expect(classifyRLC(200.1, L, C)).toBe("overdamped");
    expect(classifyRLC(1000, L, C)).toBe("overdamped");
  });

  it("LC and RLC natural responses match RK4 in every regime", () => {
    const V0 = 5;
    const L = 0.01;
    const C = 1e-6;
    for (const R of [0, 40, 200, 800]) {
      const nat = rlcNatural(V0, R, L, C);
      const T = 10 / nat.omega0;
      // State [q, i]: L i' = -R i - q / C.
      const sol = rk4Vec((_, [q = 0, i = 0]) => [i, (-R * i - q / C) / L], [C * V0, 0], 0, T, 4000);
      for (const { t, y } of sol.filter((_, k) => k % 400 === 0)) {
        expect(Math.abs((y[0] ?? 0) / C - nat.v(t))).toBeLessThan(1e-6 * V0);
        expect(Math.abs((y[1] ?? 0) - nat.i(t))).toBeLessThan(1e-6 * V0 * Math.sqrt(C / L));
      }
    }
    // LC: pure cosine with period 2 pi sqrt(LC); energy shuttles between C and L.
    const lc = rlcNatural(V0, 0, L, C);
    const T0 = 2 * Math.PI * Math.sqrt(L * C);
    expect(lc.v(T0)).toBeCloseTo(V0, 9);
    expect(lc.v(T0 / 2)).toBeCloseTo(-V0, 9);
    const t = 0.37 * T0;
    expect(0.5 * C * lc.v(t) ** 2 + 0.5 * L * lc.i(t) ** 2).toBeCloseTo(0.5 * C * V0 * V0, 15);
  });
});

describe("series RLC phasors", () => {
  const V0 = 10;
  const R = 50;
  const L = 0.1;
  const C = 10e-6;

  it("impedance and phase angle", () => {
    const f = 300;
    const s = seriesAC(V0, R, L, C, f);
    const XL = 2 * Math.PI * f * L;
    const XC = 1 / (2 * Math.PI * f * C);
    expect(s.Z).toBeCloseTo(Math.sqrt(R * R + (XL - XC) ** 2), 10);
    expect(s.phi).toBeCloseTo(Math.atan((XL - XC) / R), 12);
    expect(s.phi).toBeGreaterThan(0); // above resonance: inductive, V leads I
    expect(seriesAC(V0, R, L, C, 50).phi).toBeLessThan(0);
    expect(s.I0).toBeCloseTo(V0 / s.Z, 12);
    // Phasor sum: V_R along I, V_L - V_C at 90 degrees, total V0.
    expect(Math.hypot(s.VR, s.VL - s.VC)).toBeCloseTo(V0, 10);
    expect(s.Pavg).toBeCloseTo(0.5 * s.I0 * s.I0 * R, 12);
  });

  it("resonance at f0 = 1/(2 pi sqrt(LC)) with peak current V0/R; bandwidth f0/Q", () => {
    const f0 = resonantFrequency(L, C);
    expect(f0).toBeCloseTo(1 / (2 * Math.PI * Math.sqrt(1e-6)), 9);
    const s = seriesAC(V0, R, L, C, f0);
    expect(s.Z).toBeCloseTo(R, 9);
    expect(s.phi).toBeCloseTo(0, 9);
    expect(s.I0).toBeCloseTo(V0 / R, 9);
    expect(s.pf).toBeCloseTo(1, 12);
    // It is the maximum of I(f).
    let best = 0;
    let fBest = 0;
    for (let k = 0; k <= 20000; k++) {
      const f = 10 * 10 ** ((3 * k) / 20000);
      const I = seriesAC(V0, R, L, C, f).I0;
      if (I > best) [best, fBest] = [I, f];
    }
    expect(rel(fBest, f0)).toBeLessThan(5e-4);
    expect(best).toBeLessThanOrEqual(V0 / R + 1e-12);
    const { f1, f2, bandwidth } = halfPowerFrequencies(R, L, C);
    expect(seriesAC(V0, R, L, C, f1).I0).toBeCloseTo(V0 / R / Math.SQRT2, 10);
    expect(seriesAC(V0, R, L, C, f2).I0).toBeCloseTo(V0 / R / Math.SQRT2, 10);
    expect(bandwidth).toBeCloseTo(f0 / qualityFactor(R, L, C), 9);
    expect(Math.sqrt(f1 * f2)).toBeCloseTo(f0, 9);
  });
});

describe("si formatting", () => {
  it("uses engineering prefixes", () => {
    expect(si(0.0123, "A")).toBe("12.3 mA");
    expect(si(100, "Ω")).toBe("100 Ω");
    expect(si(2e-5, "T")).toBe("20 µT");
    expect(si(0, "V")).toBe("0 V");
  });
});
