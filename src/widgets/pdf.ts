/** Probability densities for the PdfExplorer widget (pure, unit-tested). */
import { approximate } from "./numeric";

export type Dist = "uniform" | "exponential" | "normal" | "triangular";

export interface Density {
  label: string;
  f: (x: number) => number;
  /** Plot / integration window. */
  lo: number;
  hi: number;
  mean: number;
  median: number;
  tex: string;
}

/** `p` is the distribution's main parameter: width (uniform), mean (exponential), sigma (normal), peak (triangular on [0, 1]). */
export function density(d: Dist, p: number): Density {
  switch (d) {
    case "uniform":
      return { label: "Uniform", f: (x) => (x >= 0 && x <= p ? 1 / p : 0), lo: -0.5, hi: 10.5, mean: p / 2, median: p / 2, tex: `\\tfrac{1}{${fmt(p)}}\\ \\text{on } [0, ${fmt(p)}]` };
    case "exponential":
      return {
        label: "Exponential",
        f: (x) => (x >= 0 ? Math.exp(-x / p) / p : 0),
        lo: -0.5,
        hi: 10.5,
        mean: p,
        median: p * Math.LN2,
        tex: `\\tfrac{1}{${fmt(p)}}e^{-x/${fmt(p)}}`,
      };
    case "normal":
      return {
        label: "Normal",
        f: (x) => Math.exp(-((x - 5) ** 2) / (2 * p * p)) / (p * Math.sqrt(2 * Math.PI)),
        lo: -0.5,
        hi: 10.5,
        mean: 5,
        median: 5,
        tex: `\\tfrac{1}{${fmt(p)}\\sqrt{2\\pi}}e^{-(x - 5)^2/(2\\cdot${fmt(p)}^2)}`,
      };
    case "triangular": {
      // Triangle on [0, 10] with peak at c = 10p.
      const c = 10 * p;
      const f = (x: number) => (x < 0 || x > 10 ? 0 : x <= c ? (0.2 * x) / c : (0.2 * (10 - x)) / (10 - c));
      const median = c >= 5 ? Math.sqrt(5 * c) : 10 - Math.sqrt(5 * (10 - c));
      return { label: "Triangular", f, lo: -0.5, hi: 10.5, mean: (10 + c) / 3, median, tex: `\\text{triangle on } [0, 10],\\ \\text{peak at } ${fmt(c)}` };
    }
  }
}

function fmt(x: number) {
  return Number.isInteger(x) ? String(x) : x.toFixed(2);
}

export function prob(D: Density, a: number, b: number, n = 2000): number {
  return approximate(D.f, Math.min(a, b), Math.max(a, b), n, "midpoint");
}

export function numericMean(D: Density, n = 6000): number {
  return approximate((x) => x * D.f(x), D.lo, 60, n, "midpoint");
}
