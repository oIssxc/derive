/** Regions and centroid numerics for the CentroidExplorer widget (pure, unit-tested). */
import { approximate } from "./numeric";

export interface Region {
  label: string;
  top: (x: number) => number;
  bottom: (x: number) => number;
  a: number;
  b: number;
  tex: string;
}

export type RegionId = "cap" | "lens" | "sqrt" | "semicircle" | "decay";

export function regionFor(id: RegionId, b = 3): Region {
  switch (id) {
    case "cap":
      return { label: "Parabolic cap", top: () => 4, bottom: (x) => x * x, a: -2, b: 2, tex: "x^2 \\le y \\le 4" };
    case "lens":
      return { label: "Between x and x²", top: (x) => x, bottom: (x) => x * x, a: 0, b: 1, tex: "x^2 \\le y \\le x" };
    case "sqrt":
      return { label: "Under √x", top: (x) => Math.sqrt(Math.max(0, x)), bottom: () => 0, a: 0, b: 4, tex: "0 \\le y \\le \\sqrt x" };
    case "semicircle":
      return {
        label: "Half disk",
        top: (x) => Math.sqrt(Math.max(0, 4 - x * x)),
        bottom: () => 0,
        a: -2,
        b: 2,
        tex: "0 \\le y \\le \\sqrt{4 - x^2}",
      };
    case "decay":
      return { label: "Under e^(−x)", top: (x) => Math.exp(-x), bottom: () => 0, a: 0, b, tex: `0 \\le y \\le e^{-x},\\ 0 \\le x \\le ${b.toFixed(1)}` };
  }
}

/** Area, moments and centroid of a uniform lamina between bottom and top on [a, b]. */
export function centroid(r: Region, n = 800) {
  const h = (x: number) => r.top(x) - r.bottom(x);
  const A = approximate(h, r.a, r.b, n, "simpson");
  const My = approximate((x) => x * h(x), r.a, r.b, n, "simpson");
  const Mx = approximate((x) => 0.5 * (r.top(x) ** 2 - r.bottom(x) ** 2), r.a, r.b, n, "simpson");
  return { A, My, Mx, xbar: My / A, ybar: Mx / A };
}
