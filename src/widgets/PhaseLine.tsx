import { useMemo, useState } from "react";
import { Coordinates, Line, Mafs, Plot, Point, Polyline } from "mafs";
import { Tex } from "@/components/math/Tex";
import { Segmented, Slider, WidgetFrame } from "./WidgetFrame";
import { rk4 } from "./ode";
import { equilibria, type Stability } from "./phaseline";

type Preset = "harvest" | "pitchfork" | "allee";

const PRESETS: Record<
  Preset,
  {
    label: string;
    tex: (p: number) => string;
    f: (p: number) => (y: number) => number;
    param: { label: string; min: number; max: number; step: number; init: number };
    y: [number, number];
    fy: [number, number];
    T: number;
    note: (p: number) => string;
  }
> = {
  harvest: {
    label: "Harvesting",
    tex: (H) => `y^{\\prime} = y\\left(1 - \\tfrac{y}{10}\\right) - ${H.toFixed(2)}`,
    f: (H) => (y) => y * (1 - y / 10) - H,
    param: { label: "Harvest rate H", min: 0, max: 3.5, step: 0.05, init: 1.6 },
    y: [-1, 12],
    fy: [-4, 3],
    T: 12,
    note: (H) =>
      H < 2.5 - 1e-9
        ? "Two equilibria: the upper one is the sustainable stable population, the lower one a threshold below which the stock collapses."
        : H < 2.5 + 1e-9
          ? "Critical harvest rK/4 = 2.5: the two equilibria have merged into one semistable point (a saddle-node bifurcation)."
          : "Above the critical rate rK/4 = 2.5 there is no equilibrium at all: every population is driven to zero in finite time.",
  },
  pitchfork: {
    label: "Pitchfork",
    tex: (a) => `y^{\\prime} = ${a.toFixed(2)}\\,y - y^3`,
    f: (a) => (y) => a * y - y ** 3,
    param: { label: "Parameter a", min: -1, max: 2, step: 0.05, init: 1 },
    y: [-2, 2],
    fy: [-3, 3],
    T: 8,
    note: (a) =>
      a <= 0
        ? "For a ≤ 0 the origin is the only equilibrium and it is stable."
        : "For a > 0 the origin has become unstable and two stable equilibria ±√a have appeared (a pitchfork bifurcation).",
  },
  allee: {
    label: "Allee threshold",
    tex: (a) => `y^{\\prime} = y\\,(y - ${a.toFixed(2)})(1 - y)`,
    f: (a) => (y) => y * (y - a) * (1 - y),
    param: { label: "Threshold a", min: 0.05, max: 0.95, step: 0.05, init: 0.3 },
    y: [-0.2, 1.3],
    fy: [-0.15, 0.15],
    T: 40,
    note: () => "Populations below the threshold a die out; above it they grow to the carrying capacity 1. The threshold is an unstable equilibrium.",
  },
};

const COLOR: Record<Stability, string> = { stable: "#7EE787", unstable: "#FF7B72", semistable: "#FFB36B" };

/** Phase line of an autonomous equation y' = f(y): the graph of f, its equilibria with their
 *  stability, and solution curves y(t), with a parameter slider to watch bifurcations happen. */
export default function PhaseLine({ preset: p0 = "harvest" as Preset }: { preset?: Preset }) {
  const [preset, setPreset] = useState<Preset>(p0 in PRESETS ? p0 : "harvest");
  const P = PRESETS[preset];
  const [param, setParam] = useState(P.param.init);
  const choose = (v: Preset) => {
    setPreset(v);
    setParam(PRESETS[v].param.init);
  };
  const f = useMemo(() => P.f(param), [P, param]);
  const eqs = useMemo(() => equilibria(f, P.y[0], P.y[1], 3000, 1e-5), [f, P]);
  const curves = useMemo(() => {
    const n = 13;
    const out: [number, number][][] = [];
    for (let k = 0; k <= n; k++) {
      const y0 = P.y[0] + ((k + 0.5) * (P.y[1] - P.y[0])) / (n + 1);
      const lim = 3 * Math.max(Math.abs(P.y[0]), Math.abs(P.y[1]));
      out.push(rk4((_t, y) => f(y), 0, y0, P.T, 600, lim).filter(([, y]) => y >= P.y[0] - 1 && y <= P.y[1] + 1));
    }
    return out;
  }, [f, P]);

  // Arrows on the phase line (the horizontal axis of the left plot): direction of motion between equilibria.
  const arrows = useMemo(() => {
    const out: { y: number; dir: number }[] = [];
    const m = 16;
    for (let k = 0; k < m; k++) {
      const y = P.y[0] + ((k + 0.5) * (P.y[1] - P.y[0])) / m;
      if (eqs.some((e) => Math.abs(e.y - y) < (P.y[1] - P.y[0]) / 40)) continue;
      const v = f(y);
      if (v !== 0) out.push({ y, dir: Math.sign(v) });
    }
    return out;
  }, [f, eqs, P]);
  const aLen = (P.y[1] - P.y[0]) / 50;
  const aH = (P.fy[1] - P.fy[0]) / 30;

  return (
    <WidgetFrame
      title="Phase line and bifurcations"
      controls={
        <>
          <Segmented label="Model" value={preset} onChange={choose} options={(Object.keys(PRESETS) as Preset[]).map((v) => ({ value: v, label: PRESETS[v].label }))} />
          <Slider label={P.param.label} value={param} min={P.param.min} max={P.param.max} step={P.param.step} onChange={setParam} format={(x) => x.toFixed(2)} />
        </>
      }
      caption={
        <div className="space-y-1 text-sm">
          <p>
            <Tex tex={P.tex(param)} />
          </p>
          <p>
            Equilibria:{" "}
            {eqs.length === 0
              ? "none"
              : eqs.map((e, i) => (
                  <span key={i} style={{ color: COLOR[e.kind] }}>
                    {i > 0 ? ", " : ""}
                    y = {e.y.toFixed(3)} ({e.kind})
                  </span>
                ))}
          </p>
          <p className="text-muted">
            Left: the graph of f(y) with arrows on the y-axis showing which way solutions move (right where f &gt; 0). Right: solutions y(t)
            for many starting values. {P.note(param)}
          </p>
        </div>
      }
    >
      <div className="grid gap-2 md:grid-cols-2">
        <Mafs height={280} viewBox={{ x: P.y, y: P.fy, padding: 0 }} preserveAspectRatio={false} pan={false}>
          <Coordinates.Cartesian subdivisions={false} />
          <Plot.OfX y={f} color="var(--accent)" weight={3} />
          {arrows.map((a, i) => (
            <Polyline
              key={i}
              points={[
                [a.y - a.dir * aLen, aH],
                [a.y + a.dir * aLen, 0],
                [a.y - a.dir * aLen, -aH],
              ]}
              color="#C9C9C9"
              weight={2}
            />
          ))}
          {eqs.map((e, i) => (
            <Point key={i} x={e.y} y={0} color={COLOR[e.kind]} />
          ))}
        </Mafs>
        <Mafs height={280} viewBox={{ x: [0, P.T], y: P.y, padding: 0 }} preserveAspectRatio={false} pan={false}>
          <Coordinates.Cartesian subdivisions={false} />
          {eqs.map((e, i) => (
            <Line.Segment key={i} point1={[0, e.y]} point2={[P.T, e.y]} color={COLOR[e.kind]} style="dashed" weight={2} />
          ))}
          {curves.map((c, i) => (
            <Polyline key={i} points={c} color="var(--accent)" weight={2} />
          ))}
        </Mafs>
      </div>
    </WidgetFrame>
  );
}
