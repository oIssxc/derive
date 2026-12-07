import { useState } from "react";
import { Coordinates, Line, Mafs, Vector } from "mafs";
import { Tex } from "@/components/math/Tex";
import { Slider, WidgetFrame } from "./WidgetFrame";
import { vectorSum } from "./trig";

/** Add two vectors given by magnitude and direction; tip-to-tail picture plus components of the resultant. */
export default function VectorSum({ m1: a = 3, a1: b = 0, m2: c = 4, a2: d = 90 }: { m1?: number; a1?: number; m2?: number; a2?: number }) {
  const [m1, setM1] = useState(a);
  const [a1, setA1] = useState(b);
  const [m2, setM2] = useState(c);
  const [a2, setA2] = useState(d);
  const r = Math.PI / 180;
  const u: [number, number] = [m1 * Math.cos(a1 * r), m1 * Math.sin(a1 * r)];
  const s = vectorSum(m1, a1, m2, a2);
  const f = (x: number) => (Math.abs(x) < 5e-3 ? "0" : x.toFixed(2));
  return (
    <WidgetFrame
      title="Vector sum"
      controls={
        <>
          <Slider label="|u|" value={m1} min={0} max={6} step={0.1} onChange={setM1} format={(x) => x.toFixed(1)} />
          <Slider label="u direction" value={a1} min={0} max={360} step={5} onChange={setA1} format={(x) => `${x}°`} />
          <Slider label="|v|" value={m2} min={0} max={6} step={0.1} onChange={setM2} format={(x) => x.toFixed(1)} />
          <Slider label="v direction" value={a2} min={0} max={360} step={5} onChange={setA2} format={(x) => `${x}°`} />
        </>
      }
      caption={
        <div className="space-y-1 text-sm">
          <p>
            <Tex tex={`\\mathbf u + \\mathbf v = \\langle ${f(s.x)},\\ ${f(s.y)} \\rangle,\\quad \\lVert \\mathbf u + \\mathbf v \\rVert = ${f(s.mag)},\\quad \\text{direction } ${f(s.ang)}^\\circ`} />
          </p>
          <p className="text-muted">Tip to tail: v starts where u ends. Add components, then convert back with the Pythagorean theorem and arctangent (watch the quadrant).</p>
        </div>
      }
    >
      <Mafs height={320} viewBox={{ x: [-8, 8], y: [-8, 8] }} preserveAspectRatio="contain" pan={false}>
        <Coordinates.Cartesian subdivisions={false} xAxis={{ lines: 2, labels: (x) => (Math.abs(x) <= 8 ? `${x}` : "") }} yAxis={{ lines: 2 }} />
        <Vector tip={u} color="#FFB454" />
        <Vector tail={u} tip={[s.x, s.y]} color="#5FF4D0" />
        <Vector tip={[s.x, s.y]} color="var(--accent)" weight={3} />
        <Line.Segment point1={[s.x, 0]} point2={[s.x, s.y]} color="#888" style="dashed" />
      </Mafs>
    </WidgetFrame>
  );
}
