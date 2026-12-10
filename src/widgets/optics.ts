/**
 * Pure optics and electromagnetic-wave helpers for the optics widgets
 * (EMWave, SnellLab, ThinLens, DoubleSlit, Polarizer). SI units unless a
 * name says otherwise; angles in radians.
 */

// ---------------------------------------------------------------------------
// Electromagnetic plane waves
// ---------------------------------------------------------------------------

/** Speed of light in vacuum (m/s). */
export const C_LIGHT = 299_792_458;
/** Vacuum permeability μ0 (T·m/A). */
export const MU0 = 1.25663706212e-6;
/** Vacuum permittivity ε0 = 1/(μ0 c²) (F/m). */
export const EPS0 = 1 / (MU0 * C_LIGHT * C_LIGHT);

/** Wavelength λ = c/f (m) of light of frequency f (Hz) in vacuum. */
export function wavelength(f: number): number {
  return C_LIGHT / f;
}

export type EmBand = "radio" | "microwave" | "infrared" | "visible" | "ultraviolet" | "X-ray";

/**
 * Band of the EM spectrum for a vacuum wavelength λ (m). Boundaries:
 * radio ≥ 1 m, microwave 1 mm–1 m, infrared 750 nm–1 mm, visible 380–750 nm,
 * ultraviolet 10–380 nm, X-ray below.
 */
export function emBand(lambda: number): EmBand {
  if (lambda >= 1) return "radio";
  if (lambda >= 1e-3) return "microwave";
  if (lambda > 750e-9) return "infrared";
  if (lambda >= 380e-9) return "visible";
  if (lambda >= 10e-9) return "ultraviolet";
  return "X-ray";
}

/** Magnetic amplitude B0 = E0/c (T) for electric amplitude E0 (V/m). */
export function magneticAmplitude(E0: number): number {
  return E0 / C_LIGHT;
}

/** Time-averaged intensity I = E0²/(2 μ0 c) = ½ c ε0 E0² (W/m²). */
export function emIntensity(E0: number): number {
  return (E0 * E0) / (2 * MU0 * C_LIGHT);
}

/**
 * Plane wave travelling along +x: E_y = E0 cos(kx − ωt), B_z = (E0/c) cos(kx − ωt).
 * Returns the two field components (in phase) at position x and time t.
 */
export function planeWave(E0: number, lambda: number, f: number, x: number, t: number): { Ey: number; Bz: number } {
  const phase = (2 * Math.PI * x) / lambda - 2 * Math.PI * f * t;
  const Ey = E0 * Math.cos(phase);
  return { Ey, Bz: Ey / C_LIGHT };
}

// ---------------------------------------------------------------------------
// Refraction and reflection at a flat interface
// ---------------------------------------------------------------------------

/** Refraction angle from Snell's law n1 sin θ1 = n2 sin θ2, or null for total internal reflection. */
export function refractionAngle(n1: number, n2: number, theta1: number): number | null {
  const s = (n1 * Math.sin(theta1)) / n2;
  if (Math.abs(s) > 1) return null;
  return Math.asin(s);
}

/** Critical angle θc = asin(n2/n1), defined only when n1 > n2; otherwise null. */
export function criticalAngle(n1: number, n2: number): number | null {
  return n1 > n2 ? Math.asin(n2 / n1) : null;
}

/** Brewster's angle θB = atan(n2/n1), where p-polarized reflection vanishes. */
export function brewsterAngle(n1: number, n2: number): number {
  return Math.atan2(n2, n1);
}

/**
 * Fresnel power reflectances for s (E ⊥ plane of incidence) and p (E ∥) light.
 *   Rs = ((n1 cos θi − n2 cos θt)/(n1 cos θi + n2 cos θt))²
 *   Rp = ((n1 cos θt − n2 cos θi)/(n1 cos θt + n2 cos θi))²
 * Beyond the critical angle both are 1 (total internal reflection).
 */
export function fresnel(n1: number, n2: number, thetaI: number): { Rs: number; Rp: number; tir: boolean } {
  const thetaT = refractionAngle(n1, n2, thetaI);
  if (thetaT === null) return { Rs: 1, Rp: 1, tir: true };
  const ci = Math.cos(thetaI);
  const ct = Math.cos(thetaT);
  const rs = (n1 * ci - n2 * ct) / (n1 * ci + n2 * ct);
  const rp = (n1 * ct - n2 * ci) / (n1 * ct + n2 * ci);
  return { Rs: rs * rs, Rp: rp * rp, tir: false };
}

// ---------------------------------------------------------------------------
// Thin lenses and spherical mirrors (paraxial)
// ---------------------------------------------------------------------------

export type OpticMode = "converging" | "diverging" | "concave-mirror" | "convex-mirror";

/**
 * Signed focal length for a given element and focal-length magnitude:
 * converging lens and concave mirror f > 0, diverging lens and convex mirror f < 0.
 */
export function signedFocal(mode: OpticMode, fMag: number): number {
  const m = Math.abs(fMag);
  return mode === "converging" || mode === "concave-mirror" ? m : -m;
}

export function isMirror(mode: OpticMode): boolean {
  return mode === "concave-mirror" || mode === "convex-mirror";
}

export interface ImageInfo {
  /** Image distance from 1/do + 1/di = 1/f. Positive = real (beyond a lens, in front of a mirror). Infinity when do = f. */
  di: number;
  /** Lateral magnification m = −di/do (0 when the image is at infinity is not meaningful: Infinity). */
  m: number;
  real: boolean;
  upright: boolean;
  magnified: boolean;
  atInfinity: boolean;
}

/** Image from the thin-lens / mirror equation 1/do + 1/di = 1/f and m = −di/do (real-is-positive convention). */
export function thinLensImage(dObj: number, f: number): ImageInfo {
  const inv = 1 / f - 1 / dObj;
  if (Math.abs(inv) < 1e-12) {
    return { di: Infinity, m: Infinity, real: false, upright: false, magnified: true, atInfinity: true };
  }
  const di = 1 / inv;
  const m = -di / dObj;
  return { di, m, real: di > 0, upright: m > 0, magnified: Math.abs(m) > 1, atInfinity: false };
}

export interface RaySegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  /** incident: object → element; outgoing: element → onward (real light); virtual: dashed back-extension. */
  kind: "incident" | "outgoing" | "virtual";
  /** Which principal ray: 1 parallel → focus, 2 through centre/vertex, 3 via focus → parallel. */
  ray: 1 | 2 | 3;
}

/**
 * The three principal rays from the tip of an object of height h at distance dObj
 * in front of the element (element at x = 0, object at x = −dObj, light travels +x).
 * For mirrors the outgoing and virtual pieces are reflected (x → −x), so real
 * mirror images land at x = −di in front of the mirror and virtual ones behind.
 * `reach` is how far the outgoing rays are drawn (in x).
 */
export function principalRays(mode: OpticMode, dObj: number, h: number, fMag: number, reach: number): RaySegment[] {
  const f = signedFocal(mode, fMag);
  const img = thinLensImage(dObj, f);
  const flip = isMirror(mode) ? -1 : 1;
  const out: RaySegment[] = [];
  // Rays expressed in "unfolded" lens coordinates as (point on element, outgoing slope).
  const rays: { ray: 1 | 2 | 3; y0: number; slope: number }[] = [
    { ray: 1, y0: h, slope: -h / f },
    { ray: 2, y0: 0, slope: -h / dObj },
  ];
  if (Math.abs(f - dObj) > 1e-9 * Math.max(1, Math.abs(f))) {
    rays.push({ ray: 3, y0: (h * f) / (f - dObj), slope: 0 });
  }
  for (const r of rays) {
    out.push({ x1: -dObj, y1: h, x2: 0, y2: r.y0, kind: "incident", ray: r.ray });
    out.push({ x1: 0, y1: r.y0, x2: flip * reach, y2: r.y0 + r.slope * reach, kind: "outgoing", ray: r.ray });
    if (!img.atInfinity && img.di < 0) {
      const xv = img.di; // unfolded: behind the incoming side
      out.push({ x1: 0, y1: r.y0, x2: flip * xv, y2: r.y0 + r.slope * xv, kind: "virtual", ray: r.ray });
    }
  }
  return out;
}

/** Where the image is drawn (element at x = 0, object at x = −do): lens x = di, mirror x = −di. */
export function imageDrawX(mode: OpticMode, di: number): number {
  return isMirror(mode) ? -di : di;
}

// ---------------------------------------------------------------------------
// Interference and diffraction
// ---------------------------------------------------------------------------

/** sinc(x) = sin(x)/x with sinc(0) = 1. */
export function sinc(x: number): number {
  return Math.abs(x) < 1e-8 ? 1 : Math.sin(x) / x;
}

export type SlitMode = "double" | "single" | "grating";

export interface SlitParams {
  /** Wavelength (m). */
  lambda: number;
  /** Slit separation, centre to centre (m). */
  d: number;
  /** Slit width (m). */
  a: number;
  /** Number of slits (grating). */
  N: number;
}

/** N-slit interference factor (sin Nα / (N sin α))², equal to 1 at principal maxima. */
export function gratingFactor(alpha: number, N: number): number {
  const s = Math.sin(alpha);
  if (Math.abs(s) < 1e-9) return 1;
  const r = Math.sin(N * alpha) / (N * s);
  return r * r;
}

/**
 * Relative intensity I/I0 at angle θ (Fraunhofer):
 *   single:  sinc²(β)                     β = π a sin θ / λ
 *   double:  cos²(α) · sinc²(β)           α = π d sin θ / λ
 *   grating: (sin Nα/(N sin α))² · sinc²(β)
 */
export function slitIntensity(mode: SlitMode, p: SlitParams, sinTheta: number): number {
  const beta = (Math.PI * p.a * sinTheta) / p.lambda;
  const env = sinc(beta) ** 2;
  if (mode === "single") return env;
  const alpha = (Math.PI * p.d * sinTheta) / p.lambda;
  if (mode === "double") return Math.cos(alpha) ** 2 * env;
  return gratingFactor(alpha, Math.max(1, Math.round(p.N))) * env;
}

/** sin θ for a point at height y on a screen a distance L away. */
export function sinThetaOnScreen(y: number, L: number): number {
  return y / Math.hypot(y, L);
}

/** Screen position y = L tan θ for a given sin θ (|sin θ| < 1). */
export function screenPosition(sinTheta: number, L: number): number {
  return (L * sinTheta) / Math.sqrt(1 - sinTheta * sinTheta);
}

/** sin θ of the bright fringes / principal maxima d sin θ = mλ, for |sin θ| < 1 (m = 0, ±1, …). */
export function principalMaxima(d: number, lambda: number): { m: number; sinTheta: number }[] {
  const out: { m: number; sinTheta: number }[] = [];
  const mMax = Math.floor((d / lambda) * (1 - 1e-12));
  for (let m = -mMax; m <= mMax; m++) out.push({ m, sinTheta: (m * lambda) / d });
  return out;
}

/** sin θ of the single-slit minima a sin θ = mλ (m = ±1, ±2, …), for |sin θ| < 1. */
export function singleSlitMinima(a: number, lambda: number): { m: number; sinTheta: number }[] {
  const out: { m: number; sinTheta: number }[] = [];
  const mMax = Math.floor((a / lambda) * (1 - 1e-12));
  for (let m = -mMax; m <= mMax; m++) if (m !== 0) out.push({ m, sinTheta: (m * lambda) / a });
  return out;
}

/** sin θ of the double-slit dark fringes d sin θ = (m + ½)λ, for |sin θ| < 1. */
export function doubleSlitMinima(d: number, lambda: number): { m: number; sinTheta: number }[] {
  const out: { m: number; sinTheta: number }[] = [];
  const mMax = Math.ceil(d / lambda);
  for (let m = -mMax - 1; m <= mMax; m++) {
    const s = ((m + 0.5) * lambda) / d;
    if (Math.abs(s) < 1) out.push({ m, sinTheta: s });
  }
  return out;
}

/** Small-angle fringe spacing Δy = λL/d. */
export function fringeSpacing(lambda: number, L: number, d: number): number {
  return (lambda * L) / d;
}

/**
 * Approximate sRGB colour of monochromatic light of wavelength λ (nm), 380–750 nm,
 * with intensity falling off near the ends of the visible range. Returns [r, g, b] in 0–255.
 */
export function wavelengthToRgb(nm: number): [number, number, number] {
  let r = 0;
  let g = 0;
  let b = 0;
  if (nm >= 380 && nm < 440) {
    r = -(nm - 440) / 60;
    b = 1;
  } else if (nm < 490) {
    g = (nm - 440) / 50;
    b = 1;
  } else if (nm < 510) {
    g = 1;
    b = -(nm - 510) / 20;
  } else if (nm < 580) {
    r = (nm - 510) / 70;
    g = 1;
  } else if (nm < 645) {
    r = 1;
    g = -(nm - 645) / 65;
  } else if (nm <= 750) {
    r = 1;
  }
  if (nm < 380 || nm > 750) return [0, 0, 0];
  let k = 1;
  if (nm < 420) k = 0.3 + (0.7 * (nm - 380)) / 40;
  else if (nm > 700) k = 0.3 + (0.7 * (750 - nm)) / 50;
  const gamma = 0.8;
  const to = (c: number) => Math.round(255 * Math.pow(c * k, gamma));
  return [to(r), to(g), to(b)];
}

// ---------------------------------------------------------------------------
// Polarization
// ---------------------------------------------------------------------------

/** Malus's law: intensity after an ideal polarizer at angle θ to the incoming polarization. */
export function malus(I: number, theta: number): number {
  return I * Math.cos(theta) ** 2;
}

export interface PolarizerStage {
  /** Transmission axis of this polarizer (rad, from vertical). */
  axis: number;
  /** Intensity after this polarizer. */
  I: number;
}

/**
 * Unpolarized light of intensity I0 through ideal polarizers with the given axes
 * (in order). The first passes I0/2; each later one obeys Malus's law relative
 * to the previous axis.
 */
export function polarizerChain(I0: number, axes: number[]): PolarizerStage[] {
  const out: PolarizerStage[] = [];
  let I = I0;
  let prev: number | null = null;
  for (const axis of axes) {
    I = prev === null ? I / 2 : malus(I, axis - prev);
    out.push({ axis, I });
    prev = axis;
  }
  return out;
}

export const DEG = Math.PI / 180;
