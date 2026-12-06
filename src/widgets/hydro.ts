/** Plate shapes and fluid-force numerics for the SubmergedPlate widget (pure, unit-tested). */
import { approximate } from "./numeric";

export type PlateShape = "rectangle" | "triangleDown" | "triangleUp" | "circle";

export interface Plate {
  label: string;
  /** Plate height (m). */
  H: number;
  /** Width at distance h below the plate's top edge, 0 <= h <= H. */
  w: (h: number) => number;
  /** Area (m^2) and centroid distance below the top edge (m), from geometry. */
  area: number;
  centroid: number;
  tex: string;
}

export const PLATES: Record<PlateShape, Plate> = {
  rectangle: { label: "Rectangle", H: 2, w: () => 2, area: 4, centroid: 1, tex: "2" },
  triangleDown: {
    label: "Triangle, point down",
    H: 2,
    w: (h) => 2 * (1 - h / 2),
    area: 2,
    centroid: 2 / 3,
    tex: "2 - h",
  },
  triangleUp: { label: "Triangle, point up", H: 2, w: (h) => h, area: 2, centroid: 4 / 3, tex: "h" },
  circle: {
    label: "Circular porthole",
    H: 2,
    w: (h) => 2 * Math.sqrt(Math.max(0, 1 - (h - 1) ** 2)),
    area: Math.PI,
    centroid: 1,
    tex: "2\\sqrt{1 - (h - 1)^2}",
  },
};

/** Fluid force F = rho g ∫ depth · width dh (N), with the plate's top edge at depth d. */
export function plateForce(p: Plate, d: number, rhoG = 9800, n = 600): number {
  return rhoG * approximate((h) => (d + h) * p.w(h), 0, p.H, n, "simpson");
}

/** Depth of the center of pressure: ∫ depth² w dh / ∫ depth w dh. */
export function centerOfPressure(p: Plate, d: number, n = 600): number {
  const m2 = approximate((h) => (d + h) ** 2 * p.w(h), 0, p.H, n, "simpson");
  const m1 = approximate((h) => (d + h) * p.w(h), 0, p.H, n, "simpson");
  return m2 / m1;
}

/** Shortcut: pressure at the centroid times area. */
export function centroidForce(p: Plate, d: number, rhoG = 9800): number {
  return rhoG * (d + p.centroid) * p.area;
}
