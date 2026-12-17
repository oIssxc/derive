import { useState } from "react";
import { Coordinates, Line, Mafs, Point, Polyline, useMovablePoint } from "mafs";
import { Tex } from "@/components/math/Tex";
import { Segmented, Slider, WidgetFrame } from "./WidgetFrame";
import { eigenSummary, orbit, type Mat2, type Vec2 } from "./linalg";

const rot = (r: number, deg: number): Mat2 => {
  const t = (deg * Math.PI) / 180;
  return [r * Math.cos(t), -r * Math.sin(t), r * Math.sin(t), r * Math.cos(t)];
};

const PRESETS: Record<string, { label: string; M: Mat2; start: Vec2; note: string }> = {
  saddle: { label: "Growth vs decay", M: [1.1, 0.2, 0.1, 0.8], start: [-3, 4], note: "One eigenvalue is above 1 and one below. Every orbit is pulled toward the growing eigen-direction, then rides out along it." },
  decay: { label: "Both decay", M: [0.8, 0.1, 0.05, 0.7], start: [4, 4], note: "Both eigenvalues are below 1 in size, so every orbit shrinks to 0. The slower one (closer to 1) decides the final approach direction." },
  markov: { label: "Markov (migration)", M: [0.9, 0.2, 0.1, 0.8], start: [1, 5], note: "A column-stochastic matrix: λ = 1 and λ = 0.7. The total x + y is conserved and every orbit settles on the λ = 1 line: the steady state." },
  spiralIn: { label: "Spiral in", M: rot(0.92, 25), start: [4, 0], note: "Complex eigenvalues r(cos θ ± i sin θ) with r = 0.92: each step turns by 25° and shrinks by 8%." },
  spiralOut: { label: "Spiral out", M: rot(1.04, 20), start: [0.6, 0], note: "Complex eigenvalues with |λ| = 1.04 > 1: the orbit turns 20° per step and slowly grows." },
};

const evenLabel = (v: number) => (v % 2 === 0 ? `${v}` : "");
const f2 = (v: number) => (Math.abs(v) < 5e-3 ? "0" : v.toFixed(2));

/** Iterate x_{k+1} = A x_k from a draggable start. Eigenvalues predict the long-run behavior; eigen-lines show where orbits line up. */
export default function DynamicalSystem({ preset = "saddle" }: { preset?: string }) {
  const [key, setKey] = useState(PRESETS[preset] ? preset : "saddle");
  const P = PRESETS[key]!;
  const [steps, setSteps] = useState(15);
  const start = useMovablePoint(P.start, { color: "#FF7A90" });
  const pts = orbit(P.M, start.point as Vec2, steps, 60);
  const e = eigenSummary(P.M);
  const [a, b, c, d] = P.M;
  const mags = e.complex ? [Math.hypot(e.re[0], e.im[0])] : [Math.abs(e.re[0]), Math.abs(e.re[1])];
  const eigTex = e.complex
    ? `\\lambda = ${f2(e.re[0])} \\pm ${f2(e.im[0])}i,\\ |\\lambda| = ${f2(mags[0]!)}`
    : `\\lambda_1 = ${f2(e.re[0])},\\ \\lambda_2 = ${f2(e.re[1])}`;
  const last = pts[pts.length - 1]!;

  return (
    <WidgetFrame
      title="Discrete dynamical system"
      controls={
        <>
          <Segmented
            label="System"
            value={key}
            onChange={(k) => {
              setKey(k);
              start.setPoint(PRESETS[k]!.start);
            }}
            options={Object.entries(PRESETS).map(([v, p]) => ({ value: v, label: p.label }))}
          />
          <Slider label="steps k" value={steps} min={1} max={40} step={1} onChange={setSteps} />
        </>
      }
      caption={
        <div className="space-y-1 text-sm">
          <p>
            <Tex tex={`\\mathbf x_{k+1} = \\begin{bmatrix} ${f2(a)} & ${f2(b)} \\\\ ${f2(c)} & ${f2(d)} \\end{bmatrix}\\mathbf x_k,\\quad ${eigTex},\\quad \\mathbf x_{${pts.length - 1}} = (${f2(last[0])}, ${f2(last[1])})`} />
          </p>
          <p className="text-muted">{P.note} Drag the red start point.</p>
        </div>
      }
    >
      <Mafs height={340} viewBox={{ x: [-6, 6], y: [-6, 6] }} preserveAspectRatio="contain" pan={false}>
        <Coordinates.Cartesian subdivisions={false} xAxis={{ labels: evenLabel }} yAxis={{ labels: evenLabel }} />
        {!e.complex && e.vectors.map(({ v }, k) => <Line.ThroughPoints key={k} point1={[0, 0]} point2={v} color="#C9A7FF" style="dashed" />)}
        <Polyline points={pts} color="var(--accent)" weight={1.5} />
        {pts.slice(1).map(([x, y], k) => (
          <Point key={k} x={x} y={y} color="var(--accent)" opacity={0.4 + (0.6 * (k + 1)) / pts.length} />
        ))}
        {start.element}
      </Mafs>
    </WidgetFrame>
  );
}
