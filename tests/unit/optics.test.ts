import { describe, expect, it } from "vitest";
import {
  C_LIGHT,
  DEG,
  EPS0,
  MU0,
  brewsterAngle,
  criticalAngle,
  doubleSlitMinima,
  emBand,
  emIntensity,
  fresnel,
  imageDrawX,
  magneticAmplitude,
  malus,
  planeWave,
  polarizerChain,
  principalMaxima,
  principalRays,
  refractionAngle,
  screenPosition,
  signedFocal,
  singleSlitMinima,
  sinThetaOnScreen,
  slitIntensity,
  thinLensImage,
  wavelength,
  wavelengthToRgb,
  type OpticMode,
  type SlitParams,
} from "@/widgets/optics";

describe("EM plane waves", () => {
  it("λ = c/f and band labels", () => {
    expect(wavelength(100e6)).toBeCloseTo(2.998, 3); // FM radio
    expect(emBand(wavelength(100e6))).toBe("radio");
    expect(emBand(wavelength(2.45e9))).toBe("microwave"); // 12 cm
    expect(emBand(10e-6)).toBe("infrared");
    expect(emBand(550e-9)).toBe("visible");
    expect(emBand(200e-9)).toBe("ultraviolet");
    expect(emBand(1e-10)).toBe("X-ray");
  });

  it("B0 = E0/c and I = E0²/(2μ0c) = ½cε0E0²", () => {
    expect(magneticAmplitude(300)).toBeCloseTo(300 / C_LIGHT, 18);
    expect(EPS0).toBeCloseTo(8.8541878128e-12, 20);
    const E0 = 1000;
    expect(emIntensity(E0)).toBeCloseTo(0.5 * C_LIGHT * EPS0 * E0 * E0, 6);
    expect(emIntensity(E0)).toBeCloseTo((E0 * E0) / (2 * MU0 * C_LIGHT), 9);
    expect(emIntensity(E0)).toBeCloseTo(1327.6, 0); // about solar intensity for E0 ≈ 1 kV/m
  });

  it("E and B are in phase with E = cB everywhere", () => {
    for (const [x, t] of [[0, 0], [0.3, 1e-9], [1.7, 2.2e-9]] as const) {
      const { Ey, Bz } = planeWave(5, 0.5, C_LIGHT / 0.5, x, t);
      expect(Ey).toBeCloseTo(C_LIGHT * Bz, 9);
    }
    // travelling along +x: the field pattern at t = T/4 is the t = 0 pattern shifted by λ/4
    const lam = 2;
    const f = C_LIGHT / lam;
    expect(planeWave(1, lam, f, 0.7 + lam / 4, 1 / (4 * f)).Ey).toBeCloseTo(planeWave(1, lam, f, 0.7, 0).Ey, 9);
  });
});

describe("Snell's law and Fresnel reflection", () => {
  it("n1 sin θ1 = n2 sin θ2", () => {
    const t2 = refractionAngle(1, 1.5, 30 * DEG);
    expect(t2).not.toBeNull();
    expect(1.5 * Math.sin(t2 as number)).toBeCloseTo(Math.sin(30 * DEG), 12);
    expect(refractionAngle(1.33, 1.33, 0.7)).toBeCloseTo(0.7, 12);
  });

  it("critical angle and total internal reflection", () => {
    const tc = criticalAngle(1.5, 1) as number;
    expect(tc / DEG).toBeCloseTo(41.81, 2);
    expect(criticalAngle(1, 1.5)).toBeNull();
    expect(refractionAngle(1.5, 1, tc - 0.01)).not.toBeNull();
    expect(refractionAngle(1.5, 1, tc + 0.01)).toBeNull();
    expect(fresnel(1.5, 1, tc + 0.01)).toEqual({ Rs: 1, Rp: 1, tir: true });
  });

  it("normal incidence R = ((n1−n2)/(n1+n2))² for both polarizations", () => {
    const { Rs, Rp } = fresnel(1, 1.5, 0);
    expect(Rs).toBeCloseTo(0.04, 12);
    expect(Rp).toBeCloseTo(0.04, 12);
  });

  it("Rp vanishes at Brewster's angle tan θB = n2/n1, and θB + θt = 90°", () => {
    for (const [n1, n2] of [[1, 1.5], [1, 1.33], [1.5, 1]] as const) {
      const tb = brewsterAngle(n1, n2);
      expect(fresnel(n1, n2, tb).Rp).toBeLessThan(1e-20);
      expect(fresnel(n1, n2, tb).Rs).toBeGreaterThan(0.01);
      expect(tb + (refractionAngle(n1, n2, tb) as number)).toBeCloseTo(Math.PI / 2, 12);
    }
  });

  it("grazing incidence reflects everything", () => {
    const g = fresnel(1, 1.5, Math.PI / 2 - 1e-9);
    expect(g.Rs).toBeCloseTo(1, 6);
    expect(g.Rp).toBeCloseTo(1, 6);
  });
});

describe("thin lens and mirror equation", () => {
  it("converging lens: object at 2f images at 2f, inverted, same size, real", () => {
    const img = thinLensImage(20, signedFocal("converging", 10));
    expect(img.di).toBeCloseTo(20, 12);
    expect(img.m).toBeCloseTo(-1, 12);
    expect(img.real).toBe(true);
    expect(img.upright).toBe(false);
  });

  it("converging lens inside f: virtual, upright, magnified (magnifying glass)", () => {
    const img = thinLensImage(5, 10);
    expect(img.di).toBeCloseTo(-10, 12);
    expect(img.m).toBeCloseTo(2, 12);
    expect(img).toMatchObject({ real: false, upright: true, magnified: true });
  });

  it("object at the focal point images at infinity", () => {
    expect(thinLensImage(10, 10).atInfinity).toBe(true);
  });

  it("diverging lens and convex mirror always give virtual, upright, reduced images", () => {
    for (const mode of ["diverging", "convex-mirror"] as OpticMode[]) {
      const f = signedFocal(mode, 10);
      expect(f).toBe(-10);
      for (const dObj of [2, 10, 25, 80]) {
        const img = thinLensImage(dObj, f);
        expect(1 / dObj + 1 / img.di).toBeCloseTo(1 / f, 12);
        expect(img).toMatchObject({ real: false, upright: true, magnified: false });
        expect(img.di).toBeLessThan(0);
        expect(Math.abs(img.di)).toBeLessThan(10);
      }
    }
    expect(thinLensImage(10, -10).di).toBeCloseTo(-5, 12);
  });

  it("concave mirror: real inverted image beyond f, virtual upright one inside f", () => {
    const f = signedFocal("concave-mirror", 10);
    expect(f).toBe(10);
    const far = thinLensImage(30, f);
    expect(far.di).toBeCloseTo(15, 12);
    expect(far.m).toBeCloseTo(-0.5, 12);
    expect(far).toMatchObject({ real: true, upright: false, magnified: false });
    const near = thinLensImage(6, f);
    expect(near.di).toBeCloseTo(-15, 12);
    expect(near).toMatchObject({ real: false, upright: true, magnified: true });
    // drawn in front of the mirror when real, behind when virtual
    expect(imageDrawX("concave-mirror", far.di)).toBeLessThan(0);
    expect(imageDrawX("concave-mirror", near.di)).toBeGreaterThan(0);
    expect(imageDrawX("converging", far.di)).toBeGreaterThan(0);
  });

  it("all three principal rays meet at the image point (real or virtual)", () => {
    const cases: [OpticMode, number][] = [
      ["converging", 25], ["converging", 6], ["diverging", 15],
      ["concave-mirror", 30], ["concave-mirror", 5], ["convex-mirror", 12],
    ];
    for (const [mode, dObj] of cases) {
      const h = 3;
      const img = thinLensImage(dObj, signedFocal(mode, 10));
      const X = imageDrawX(mode, img.di);
      const Y = img.m * h;
      const rays = principalRays(mode, dObj, h, 10, 200);
      expect(rays.filter((r) => r.kind === "incident")).toHaveLength(3);
      // the image lies on the line of each ray's outgoing (or virtual) segment
      const lines = rays.filter((r) => (img.real ? r.kind === "outgoing" : r.kind === "virtual"));
      expect(lines).toHaveLength(3);
      for (const r of lines) {
        const cross = (r.x2 - r.x1) * (Y - r.y1) - (r.y2 - r.y1) * (X - r.x1);
        expect(Math.abs(cross)).toBeLessThan(1e-8 * 200 * 10);
      }
      if (img.real) expect(rays.some((r) => r.kind === "virtual")).toBe(false);
    }
  });

  it("mirror rays go back toward the object side", () => {
    const rays = principalRays("concave-mirror", 30, 2, 10, 100);
    for (const r of rays.filter((s) => s.kind === "outgoing")) expect(r.x2).toBeLessThan(0);
    for (const r of principalRays("converging", 30, 2, 10, 100).filter((s) => s.kind === "outgoing")) expect(r.x2).toBeGreaterThan(0);
  });
});

describe("double slit, single slit and grating", () => {
  const p: SlitParams = { lambda: 600e-9, d: 0.25e-3, a: 0.05e-3, N: 8 };

  it("double slit bright fringes at d sin θ = mλ follow the sinc² envelope; dark at (m+½)λ", () => {
    const max = principalMaxima(p.d, p.lambda);
    expect(max.length).toBeGreaterThan(10);
    for (const { m, sinTheta } of max.filter((x) => Math.abs(x.m) <= 3)) {
      const beta = (Math.PI * p.a * sinTheta) / p.lambda;
      const env = beta === 0 ? 1 : (Math.sin(beta) / beta) ** 2;
      expect(slitIntensity("double", p, sinTheta)).toBeCloseTo(env, 10);
      expect(sinTheta).toBeCloseTo((m * p.lambda) / p.d, 15);
    }
    expect(slitIntensity("double", p, 0)).toBe(1);
    for (const { sinTheta } of doubleSlitMinima(p.d, p.lambda).slice(0, 20)) {
      expect(slitIntensity("double", p, sinTheta)).toBeLessThan(1e-20);
    }
  });

  it("missing order where a maximum lands on a single-slit zero (d = 5a → m = 5 vanishes)", () => {
    const s5 = (5 * p.lambda) / p.d;
    expect(slitIntensity("double", p, s5)).toBeLessThan(1e-20);
  });

  it("single slit minima at a sin θ = mλ, secondary maximum ≈ 4.7%", () => {
    const mins = singleSlitMinima(p.a, p.lambda);
    expect(mins.some((x) => x.m === 0)).toBe(false);
    for (const { sinTheta } of mins) expect(slitIntensity("single", p, sinTheta)).toBeLessThan(1e-20);
    // first secondary maximum at β ≈ 1.4303π
    const s = (1.4303 * p.lambda) / p.a;
    expect(slitIntensity("single", p, s)).toBeCloseTo(0.0472, 3);
  });

  it("grating: principal maxima of full height at d sin θ = mλ, N−1 zeros between", () => {
    const g: SlitParams = { lambda: 500e-9, d: 2e-6, a: 0.4e-6, N: 6 };
    const max = principalMaxima(g.d, g.lambda);
    expect(max.map((x) => x.m)).toEqual([-3, -2, -1, 0, 1, 2, 3]);
    for (const { sinTheta } of max) {
      const beta = (Math.PI * g.a * sinTheta) / g.lambda;
      const env = beta === 0 ? 1 : (Math.sin(beta) / beta) ** 2;
      expect(slitIntensity("grating", g, sinTheta)).toBeCloseTo(env, 8);
    }
    // zeros of the N-slit factor at d sin θ = kλ/N, k not a multiple of N
    for (let k = 1; k < g.N; k++) {
      expect(slitIntensity("grating", g, (k * g.lambda) / (g.N * g.d))).toBeLessThan(1e-20);
    }
    // more slits → sharper peaks: intensity a fixed small offset from a maximum drops
    const off = (0.1 * g.lambda) / g.d;
    expect(slitIntensity("grating", { ...g, N: 20 }, off)).toBeLessThan(slitIntensity("grating", { ...g, N: 4 }, off));
  });

  it("screen geometry: y = L tan θ inverts sin θ", () => {
    for (const y of [-0.3, 0, 0.01, 0.7]) expect(screenPosition(sinThetaOnScreen(y, 1.5), 1.5)).toBeCloseTo(y, 12);
  });

  it("wavelength colours: blue, green, red", () => {
    const [r1, , b1] = wavelengthToRgb(450);
    expect(b1).toBeGreaterThan(r1);
    const [r2, g2] = wavelengthToRgb(530);
    expect(g2).toBeGreaterThan(r2);
    const [r3, g3, b3] = wavelengthToRgb(680);
    expect(r3).toBeGreaterThan(g3);
    expect(b3).toBe(0);
  });
});

describe("polarizers", () => {
  it("first polarizer passes I0/2, then Malus's law", () => {
    const [p1, p2] = polarizerChain(100, [0, 60 * DEG]);
    expect(p1?.I).toBe(50);
    expect(p2?.I).toBeCloseTo(12.5, 12);
    expect(malus(1, 0)).toBe(1);
  });

  it("crossed polarizers block everything; a 45° middle one lets I0/8 through", () => {
    const two = polarizerChain(1, [0, 90 * DEG]);
    expect(two[1]?.I).toBeCloseTo(0, 15);
    const three = polarizerChain(1, [0, 45 * DEG, 90 * DEG]);
    expect(three[2]?.I).toBeCloseTo(1 / 8, 12);
  });

  it("the middle-polarizer transmission ⅛ sin²2φ peaks at 45°", () => {
    let best = 0;
    let bestPhi = 0;
    for (let deg = 0; deg <= 90; deg++) {
      const I = polarizerChain(1, [0, deg * DEG, 90 * DEG])[2]?.I ?? 0;
      expect(I).toBeCloseTo(Math.sin(2 * deg * DEG) ** 2 / 8, 12);
      if (I > best) {
        best = I;
        bestPhi = deg;
      }
    }
    expect(bestPhi).toBe(45);
  });
});
