/** Pure numerics for the QuadraticExplorer widget: y = ax^2 + bx + c. */
export interface QuadraticInfo {
  disc: number;
  vertex: [number, number];
  /** Real roots, sorted; empty when the discriminant is negative. */
  roots: number[];
  /** Complex roots as [re, im] pairs when disc < 0. */
  complex: [number, number][];
}

export function quadraticInfo(a: number, b: number, c: number): QuadraticInfo {
  if (a === 0) throw new Error("a must be nonzero");
  const disc = b * b - 4 * a * c;
  const h = -b / (2 * a);
  const vertex: [number, number] = [h, a * h * h + b * h + c];
  if (Math.abs(disc) < 1e-12) return { disc: 0, vertex, roots: [h], complex: [] };
  if (disc > 0) {
    // Numerically stable form: avoid cancellation in -b ± sqrt(disc).
    const q = -0.5 * (b + Math.sign(b || 1) * Math.sqrt(disc));
    const r1 = q / a;
    const r2 = q !== 0 ? c / q : -r1;
    return { disc, vertex, roots: [r1, r2].sort((x, y) => x - y), complex: [] };
  }
  const im = Math.sqrt(-disc) / (2 * Math.abs(a));
  return { disc, vertex, roots: [], complex: [[h, im], [h, -im]] };
}

/** Vertex form a(x - h)^2 + k. */
export function vertexForm(a: number, b: number, c: number): { a: number; h: number; k: number } {
  const { vertex } = quadraticInfo(a, b, c);
  return { a, h: vertex[0], k: vertex[1] };
}
