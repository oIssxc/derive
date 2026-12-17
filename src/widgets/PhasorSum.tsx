import { useState } from "react";
import { Coordinates, Line, Mafs, Plot, Point, Vector } from "mafs";
import { Tex } from "@/components/math/Tex";
import { Slider, WidgetFrame } from "./WidgetFrame";
import { cAbs, cArg, cMul, deg, fromPolar, phasorSum, rad, sinusoid, type C } from "./phasor";

const C1 = "#5FF4D0";
const C2 = "#FFB36B";
const CS = "#FF7A90";
const OMEGA = 1; // plot in units of ωt

/** Two same-frequency sinusoids as rotating phasors: their sum is one sinusoid whose phasor is the vector sum. Slide ωt to rotate everything together. */
export default function PhasorSum({ A1: a1 = 3, phi1: p1 = 0, A2: a2 = 4, phi2: p2 = -90 }: { A1?: number; phi1?: number; A2?: number; phi2?: number }) {
  const [A1, setA1] = useState(a1);
  const [phi1, setPhi1] = useState(p1);
  const [A2, setA2] = useState(a2);
  const [phi2, setPhi2] = useState(p2);
  const [wt, setWt] = useState(0);
  const P1 = fromPolar(A1, rad(phi1));
  const P2 = fromPolar(A2, rad(phi2));
  const S = phasorSum([P1, P2]);
  const rot: C = [Math.cos(wt), Math.sin(wt)];
  const R1 = cMul(P1, rot);
  const R2 = cMul(P2, rot);
  const RS = cMul(S, rot);
  const shift = 8; // time plot starts to the right of the phasor diagram
  const sc = 1; // one unit of ωt per unit of x
  const f2 = (v: number) => v.toFixed(2).replace(/\.?0+$/, "");

  return (
    <WidgetFrame
      title="Adding sinusoids with phasors"
      controls={
        <>
          <Slider label="A₁" value={A1} min={0} max={5} step={0.1} onChange={setA1} format={f2} />
          <Slider label="φ₁ (°)" value={phi1} min={-180} max={180} step={5} onChange={setPhi1} />
          <Slider label="A₂" value={A2} min={0} max={5} step={0.1} onChange={setA2} format={f2} />
          <Slider label="φ₂ (°)" value={phi2} min={-180} max={180} step={5} onChange={setPhi2} />
          <Slider label="ωt (rad)" value={wt} min={0} max={2 * Math.PI} step={0.02} onChange={setWt} format={f2} />
        </>
      }
      caption={
        <div className="space-y-1 text-sm">
          <p>
            <Tex tex={`${f2(A1)}\\cos(\\omega t ${phi1 < 0 ? "-" : "+"} ${Math.abs(phi1)}^\\circ) + ${f2(A2)}\\cos(\\omega t ${phi2 < 0 ? "-" : "+"} ${Math.abs(phi2)}^\\circ) = ${f2(cAbs(S))}\\cos(\\omega t ${cArg(S) < 0 ? "-" : "+"} ${Math.abs(deg(cArg(S))).toFixed(1)}^\\circ)`} />
          </p>
          <p className="text-muted">
            Left: the phasors (teal, orange) and their vector sum (red), all turning together at ω. Each sinusoid is the real part (horizontal coordinate) of its arrow, so the sum of the projections is the projection of the sum. Right: the three waveforms against ωt, with the current instant marked.
          </p>
        </div>
      }
    >
      <Mafs height={300} viewBox={{ x: [-6, shift + 2 * Math.PI * sc + 0.5], y: [-6, 6] }} preserveAspectRatio={false} pan={false}>
        <Coordinates.Cartesian subdivisions={false} xAxis={false} yAxis={{ labels: (v) => (v % 2 === 0 ? `${v}` : "") }} />
        <Line.Segment point1={[shift, 0]} point2={[shift + 2 * Math.PI * sc, 0]} color="#6b7280" />
        <Vector tip={R1} color={C1} weight={2.5} />
        <Vector tail={R1} tip={RS} color={C2} weight={1.5} opacity={0.6} />
        <Vector tip={R2} color={C2} weight={2.5} />
        <Vector tip={RS} color={CS} weight={3} />
        <Plot.Parametric xy={(t) => [shift + t * sc, sinusoid(P1, OMEGA, t)]} domain={[0, 2 * Math.PI]} color={C1} weight={1.5} />
        <Plot.Parametric xy={(t) => [shift + t * sc, sinusoid(P2, OMEGA, t)]} domain={[0, 2 * Math.PI]} color={C2} weight={1.5} />
        <Plot.Parametric xy={(t) => [shift + t * sc, sinusoid(S, OMEGA, t)]} domain={[0, 2 * Math.PI]} color={CS} weight={2.5} />
        <Line.Segment point1={[shift + wt * sc, -6]} point2={[shift + wt * sc, 6]} color="#9ca3af" style="dashed" />
        <Point x={shift + wt * sc} y={RS[0]} color={CS} />
      </Mafs>
    </WidgetFrame>
  );
}
