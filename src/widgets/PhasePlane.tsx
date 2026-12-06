import { useMemo, useState } from "react";
import { Coordinates, Line, Mafs, Point, Polyline, useMovablePoint } from "mafs";
import { Tex } from "@/components/math/Tex";
import { Slider, WidgetFrame } from "./WidgetFrame";
import { lotkaVolterra, rk4System } from "./ode";

/** Lotka–Volterra predator–prey: phase-plane orbit plus both populations over time. */
export default function PhasePlane() {
  const [a, setA] = useState(1);
  const [b, setB] = useState(0.5);
  const [c, setC] = useState(0.75);
  const [d, setD] = useState(0.25);
  const start = useMovablePoint([5, 1], { constrain: ([x, y]) => [Math.min(12, Math.max(0.1, x)), Math.min(8, Math.max(0.1, y))] });
  const [x0, y0] = start.point;
  const T = 30;
  const steps = 3000;
  const orbit = useMemo(() => rk4System(lotkaVolterra(a, b, c, d), x0, y0, T, steps), [a, b, c, d, x0, y0]);
  const prey = useMemo(() => orbit.map((q, i) => [(i * T) / steps, q[0]] as [number, number]), [orbit]);
  const pred = useMemo(() => orbit.map((q, i) => [(i * T) / steps, q[1]] as [number, number]), [orbit]);
  const ymaxT = Math.min(40, Math.max(4, ...orbit.map((q) => Math.max(q[0], q[1]))) * 1.15);
  const ex = c / d;
  const ey = a / b;

  const arrows = useMemo(() => {
    const F = lotkaVolterra(a, b, c, d);
    const out: [[number, number], [number, number]][] = [];
    for (let i = 1; i <= 12; i++)
      for (let j = 1; j <= 8; j++) {
        const [u, v] = F(i, j);
        const L = Math.hypot(u / 12, v / 8) || 1;
        const k = 0.03 / L;
        out.push([
          [i - (k * u) / 2, j - (k * v) / 2],
          [i + (k * u) / 2, j + (k * v) / 2],
        ]);
      }
    return out;
  }, [a, b, c, d]);

  return (
    <WidgetFrame
      title="Predator–prey phase plane"
      controls={
        <>
          <Slider label="Prey growth a" value={a} min={0.2} max={2} step={0.05} onChange={setA} format={(x) => x.toFixed(2)} />
          <Slider label="Predation b" value={b} min={0.1} max={1} step={0.05} onChange={setB} format={(x) => x.toFixed(2)} />
          <Slider label="Predator death c" value={c} min={0.2} max={2} step={0.05} onChange={setC} format={(x) => x.toFixed(2)} />
          <Slider label="Conversion d" value={d} min={0.05} max={0.6} step={0.05} onChange={setD} format={(x) => x.toFixed(2)} />
        </>
      }
      caption={
        <div className="space-y-1 text-sm">
          <p>
            <Tex tex={`x^{\\prime} = ${a}x - ${b}xy,\\quad y^{\\prime} = -${c}y + ${d}xy,\\qquad \\text{equilibrium } \\left(\\tfrac{c}{d}, \\tfrac{a}{b}\\right) = (${ex.toFixed(2)},\\ ${ey.toFixed(2)})`} />
          </p>
          <p className="text-muted">
            Left: prey <Tex tex="x" /> across, predators <Tex tex="y" /> up. Drag the starting point. Every orbit is a closed loop
            around the white equilibrium, so the populations cycle forever. Right: the same solution against time. The predator
            peak (orange) always lags the prey peak (green) by about a quarter cycle.
          </p>
        </div>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Mafs height={280} viewBox={{ x: [0, 12.5], y: [0, 8.5], padding: 0 }} preserveAspectRatio={false} pan={false}>
          <Coordinates.Cartesian subdivisions={false} xAxis={{ lines: 2 }} yAxis={{ lines: 2 }} />
          {arrows.map((s, i) => (
            <Line.Segment key={i} point1={s[0]} point2={s[1]} color="#9A9A9A" opacity={0.6} />
          ))}
          <Polyline points={orbit} color="var(--accent)" weight={2.5} />
          <Point x={ex} y={ey} color="#F0F0F0" />
          {start.element}
        </Mafs>
        <Mafs height={280} viewBox={{ x: [0, T], y: [0, ymaxT], padding: 0 }} preserveAspectRatio={false} pan={false}>
          <Coordinates.Cartesian subdivisions={false} xAxis={{ lines: 5 }} yAxis={{ lines: 2 }} />
          <Polyline points={prey} color="var(--accent)" weight={2} />
          <Polyline points={pred} color="#FFB36B" weight={2} />
        </Mafs>
      </div>
    </WidgetFrame>
  );
}
