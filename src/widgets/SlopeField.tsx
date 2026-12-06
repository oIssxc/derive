import { useMemo, useState } from "react";
import { Coordinates, Line, Mafs, Point, Polyline, useMovablePoint } from "mafs";
import { Tex } from "@/components/math/Tex";
import { Segmented, Slider, WidgetFrame } from "./WidgetFrame";
import { euler, rk4, type Rhs } from "./ode";

type Preset = "growth" | "linear" | "logistic" | "cooling" | "rc" | "riccati";

const PRESETS: Record<
  Preset,
  { label: string; tex: string; f: Rhs; x: [number, number]; y: [number, number]; start: [number, number]; note: string }
> = {
  growth: {
    label: "y′ = 0.5y",
    tex: "y^{\\prime} = 0.5\\,y",
    f: (_t, y) => 0.5 * y,
    x: [0, 6],
    y: [-4, 10],
    start: [0, 1],
    note: "Slopes depend only on y, so every horizontal row has parallel segments (autonomous). y = 0 is an unstable equilibrium.",
  },
  linear: {
    label: "y′ = t − y",
    tex: "y^{\\prime} = t - y",
    f: (t, y) => t - y,
    x: [-1, 5],
    y: [-2, 4],
    start: [0, 2],
    note: "Every solution is pulled toward the line y = t − 1, which is itself a solution. Along the isocline y = t the slope is 0.",
  },
  logistic: {
    label: "Logistic",
    tex: "y^{\\prime} = 0.8\\,y\\left(1 - \\frac{y}{10}\\right)",
    f: (_t, y) => 0.8 * y * (1 - y / 10),
    x: [0, 10],
    y: [-2, 14],
    start: [0, 1],
    note: "Two equilibria: y = 0 (unstable) and the carrying capacity y = 10 (stable). Growth is fastest at y = 5, the inflection point.",
  },
  cooling: {
    label: "Cooling",
    tex: "T^{\\prime} = -0.3\\,(T - 20)",
    f: (_t, y) => -0.3 * (y - 20),
    x: [0, 15],
    y: [0, 100],
    start: [0, 90],
    note: "Coffee at 90°C in a 20°C room. Every solution decays toward the room temperature, the stable equilibrium T = 20.",
  },
  rc: {
    label: "RC + AC input",
    tex: "v^{\\prime} = \\frac{\\sin t - v}{RC},\\ RC = 1",
    f: (t, y) => Math.sin(t) - y,
    x: [0, 15],
    y: [-1.6, 1.6],
    start: [0, 1.2],
    note: "A capacitor driven by a sine source. Whatever the starting voltage, the transient dies out and every curve merges into the same steady-state sine, lagging the input by 45°.",
  },
  riccati: {
    label: "y′ = y² − t",
    tex: "y^{\\prime} = y^2 - t",
    f: (t, y) => y * y - t,
    x: [-2, 5],
    y: [-3, 3],
    start: [-1, 0],
    note: "No elementary solution formula, but the field still tells the story: curves below a critical one funnel toward y ≈ −√t; those above blow up in finite time.",
  },
};

/** Direction field with a draggable initial condition, the RK4 solution and optional Euler steps. */
export default function SlopeField({ preset: p0 = "linear" as Preset, showEuler = false }: { preset?: Preset; showEuler?: boolean }) {
  const [preset, setPreset] = useState<Preset>(p0);
  const [eulerOn, setEulerOn] = useState(showEuler ? "on" : "off");
  const [h, setH] = useState(0.5);
  const P = PRESETS[preset];
  const start = useMovablePoint(P.start, {
    constrain: ([x, y]) => [Math.min(P.x[1], Math.max(P.x[0], x)), Math.min(P.y[1], Math.max(P.y[0], y))],
  });
  const [t0, y0] = start.point;
  const choose = (v: Preset) => {
    setPreset(v);
    start.setPoint(PRESETS[v].start);
  };

  const segs = useMemo(() => {
    const out: [[number, number], [number, number]][] = [];
    const nx = 22;
    const ny = 16;
    const dx = (P.x[1] - P.x[0]) / nx;
    const dy = (P.y[1] - P.y[0]) / ny;
    for (let i = 0; i <= nx; i++) {
      for (let j = 0; j <= ny; j++) {
        const t = P.x[0] + i * dx;
        const y = P.y[0] + j * dy;
        const m = P.f(t, y);
        // Same on-screen length for every segment. The plot is about 2.25 times wider than tall,
        // so convert both directions to (approximate) pixels before normalizing.
        const px = 720 / (P.x[1] - P.x[0]);
        const py = 320 / (P.y[1] - P.y[0]);
        const c = 9 / Math.hypot(px, (Number.isFinite(m) ? m : 0) * py);
        const ex = c;
        const ey = Number.isFinite(m) ? c * m : 0;
        out.push([
          [t - ex, y - ey],
          [t + ex, y + ey],
        ]);
      }
    }
    return out;
  }, [P]);

  const lim = 4 * Math.max(Math.abs(P.y[0]), Math.abs(P.y[1]));
  const fwd = useMemo(() => rk4(P.f, t0, y0, P.x[1], 500, lim), [P, t0, y0, lim]);
  const back = useMemo(() => rk4(P.f, t0, y0, P.x[0], 500, lim), [P, t0, y0, lim]);
  const n = Math.max(1, Math.floor((P.x[1] - t0) / h + 1e-9));
  const eu = useMemo(() => euler(P.f, t0, y0, h, n), [P, t0, y0, h, n]);
  const last = eu.at(-1) ?? [t0, y0];
  const exactAtLast = fwd.reduce((best, q) => (Math.abs(q[0] - last[0]) < Math.abs(best[0] - last[0]) ? q : best), fwd[0] ?? [t0, y0]);

  return (
    <WidgetFrame
      title="Direction field"
      controls={
        <>
          <Segmented label="Equation" value={preset} onChange={choose} options={(Object.keys(PRESETS) as Preset[]).map((v) => ({ value: v, label: PRESETS[v].label }))} />
          <Segmented label="Euler steps" value={eulerOn} onChange={setEulerOn} options={[{ value: "off", label: "Hide" }, { value: "on", label: "Show" }]} />
          {eulerOn === "on" && <Slider label="Step h" value={h} min={0.05} max={2} step={0.05} onChange={setH} format={(x) => x.toFixed(2)} />}
        </>
      }
      caption={
        <div className="space-y-1 text-sm">
          <p>
            <Tex tex={`${P.tex},\\qquad \\text{start } (${t0.toFixed(2)},\\ ${y0.toFixed(2)})`} />
          </p>
          {eulerOn === "on" && (
            <p>
              <Tex
                tex={`\\text{Euler, } h = ${h.toFixed(2)},\\ ${n}\\text{ steps: } y(${last[0].toFixed(2)}) \\approx ${last[1].toFixed(3)}\\quad(\\text{accurate} \\approx ${exactAtLast[1].toFixed(3)})`}
              />
            </p>
          )}
          <p className="text-muted">
            Drag the point to change the initial condition. Each segment has the slope the equation demands at that point; the
            solution curve follows them. {P.note}
          </p>
        </div>
      }
    >
      <Mafs height={320} viewBox={{ x: P.x, y: P.y, padding: 0 }} preserveAspectRatio={false} pan={false}>
        <Coordinates.Cartesian subdivisions={false} />
        {segs.map((s, i) => (
          <Line.Segment key={i} point1={s[0]} point2={s[1]} color="#9A9A9A" opacity={0.7} weight={1.5} />
        ))}
        <Polyline points={back} color="var(--accent)" weight={3} />
        <Polyline points={fwd} color="var(--accent)" weight={3} />
        {eulerOn === "on" && (
          <>
            <Polyline points={eu} color="#FFB36B" weight={2} />
            {eu.map((q, i) => (
              <Point key={i} x={q[0]} y={q[1]} color="#FFB36B" />
            ))}
          </>
        )}
        {start.element}
      </Mafs>
    </WidgetFrame>
  );
}
