import { useMemo, useState } from "react";
import { Coordinates, Mafs, Plot, Point, Polyline } from "mafs";
import { Tex } from "@/components/math/Tex";
import { Segmented, Slider, WidgetFrame } from "./WidgetFrame";
import { finalError, observedOrder, solve, type Method, type Rhs } from "./odemethods";

type Preset = "growth" | "linear" | "rc";

const PRESETS: Record<
  Preset,
  { label: string; tex: string; f: Rhs; exact: (t: number) => number; y0: number; T: number; y: [number, number]; maxN: number; note: string }
> = {
  growth: {
    label: "y′ = y",
    tex: "y^{\\prime} = y,\\quad y(0) = 1,\\quad y = e^{t}",
    f: (_t, y) => y,
    exact: (t) => Math.exp(t),
    y0: 1,
    T: 2,
    y: [0, 8],
    maxN: 40,
    note: "The solution bends upward, so Euler (tangent lines) always lands below it.",
  },
  linear: {
    label: "y′ = t + y",
    tex: "y^{\\prime} = t + y,\\quad y(0) = 1,\\quad y = 2e^{t} - t - 1",
    f: (t, y) => t + y,
    exact: (t) => 2 * Math.exp(t) - t - 1,
    y0: 1,
    T: 1,
    y: [0.8, 3.6],
    maxN: 40,
    note: "The lesson's first worked example: try 2 steps and compare with the hand computation.",
  },
  rc: {
    label: "RC charging (stiffness)",
    tex: "v^{\\prime} = -(v - 5)/\\tau,\\ \\tau = 1,\\quad v(0) = 0,\\quad v = 5(1 - e^{-t})",
    f: (_t, v) => -(v - 5),
    exact: (t) => 5 * (1 - Math.exp(-t)),
    y0: 0,
    T: 12,
    y: [-4, 14],
    maxN: 48,
    note: "Use few steps (h > 2τ = 2): Euler rings and blows up although the true voltage never overshoots. On this real decay Heun has the same limit h < 2τ, while RK4 tolerates up to about 2.79τ.",
  },
};

const METHODS: { m: Method; label: string; color: string; p: number }[] = [
  { m: "euler", label: "Euler", color: "#FF7B72", p: 1 },
  { m: "heun", label: "Heun", color: "#FFB36B", p: 2 },
  { m: "rk4", label: "RK4", color: "#7EE787", p: 4 },
];

function fmt(e: number): string {
  if (!Number.isFinite(e)) return "blew up";
  if (e === 0) return "0";
  return e < 1e-3 || e >= 1e4 ? e.toExponential(2) : e.toFixed(4);
}

/** Euler, Heun and RK4 side by side against the exact solution, with the error at the final time
 *  for step h and h/2 and the observed order log2(E(h)/E(h/2)). */
export default function OdeMethodsCompare({ preset: p0 = "growth" as Preset }: { preset?: Preset }) {
  const [preset, setPreset] = useState<Preset>(p0 in PRESETS ? p0 : "growth");
  const P = PRESETS[preset];
  const [n, setN] = useState(4);
  const choose = (v: Preset) => {
    setPreset(v);
    setN(4);
  };
  const h = P.T / n;
  const rows = useMemo(
    () =>
      METHODS.map((M) => {
        const pts = solve(M.m, P.f, 0, P.y0, h, n);
        const eh = finalError(M.m, P.f, P.exact, 0, P.y0, h, n);
        const eh2 = finalError(M.m, P.f, P.exact, 0, P.y0, h / 2, 2 * n);
        return { ...M, pts, eh, eh2, order: Number.isFinite(eh) && Number.isFinite(eh2) && eh2 > 0 ? observedOrder(eh, eh2) : NaN };
      }),
    [P, h, n],
  );
  const clip = (pts: [number, number][]) => pts.map(([t, y]) => [t, Math.max(P.y[0] - 50, Math.min(P.y[1] + 50, y))] as [number, number]);

  return (
    <WidgetFrame
      title="Euler vs Heun vs RK4"
      controls={
        <>
          <Segmented label="Equation" value={preset} onChange={choose} options={(Object.keys(PRESETS) as Preset[]).map((v) => ({ value: v, label: PRESETS[v].label }))} />
          <Slider label="Steps n" value={n} min={1} max={P.maxN} step={1} onChange={setN} format={(x) => `${x} (h = ${(P.T / x).toFixed(3)})`} />
        </>
      }
      caption={
        <div className="space-y-2 text-sm">
          <p>
            <Tex tex={P.tex} />
          </p>
          <table className="w-full text-left font-mono text-xs">
            <thead>
              <tr className="text-muted">
                <th className="pr-2">method</th>
                <th className="pr-2">error at t = {P.T}, step h</th>
                <th className="pr-2">step h/2</th>
                <th>observed order</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.m} style={{ color: r.color }}>
                  <td className="pr-2">{r.label} (p = {r.p})</td>
                  <td className="pr-2">{fmt(r.eh)}</td>
                  <td className="pr-2">{fmt(r.eh2)}</td>
                  <td>{Number.isFinite(r.order) ? r.order.toFixed(2) : "n/a"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-muted">
            White: exact solution. Halving h should divide the errors by about 2, 4 and 16, so the observed orders approach 1, 2 and 4 as n
            grows. {P.note}
          </p>
        </div>
      }
    >
      <Mafs height={300} viewBox={{ x: [0, P.T], y: P.y, padding: 0 }} preserveAspectRatio={false} pan={false}>
        <Coordinates.Cartesian subdivisions={false} />
        <Plot.OfX y={P.exact} color="#E6E6E6" weight={2} />
        {rows.map((r) => (
          <Polyline key={r.m} points={clip(r.pts)} color={r.color} weight={2} />
        ))}
        {n <= 24 &&
          rows.map((r) =>
            r.pts
              .filter(([, y]) => y >= P.y[0] && y <= P.y[1])
              .map(([t, y], i) => <Point key={`${r.m}${i}`} x={t} y={y} color={r.color} />),
          )}
      </Mafs>
    </WidgetFrame>
  );
}
