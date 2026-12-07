import { useState } from "react";
import { Coordinates, Line, Mafs, Plot } from "mafs";
import { Tex } from "@/components/math/Tex";
import { Slider, WidgetFrame } from "./WidgetFrame";
import { sinusoidInfo } from "./trig";

const f2 = (x: number) => (Math.abs(x) < 5e-3 ? "0" : x.toFixed(2));

/** y = A sin(Bx - C) + D (or cos) with sliders; the plain sin x / cos x stays faint for comparison. */
export default function SinusoidExplorer({
  A: A0 = 2,
  B: B0 = 1,
  C: C0 = 0,
  D: D0 = 0,
  fn = "sin",
}: {
  A?: number;
  B?: number;
  C?: number;
  D?: number;
  fn?: "sin" | "cos";
}) {
  const [A, setA] = useState(A0);
  const [B, setB] = useState(B0);
  const [C, setC] = useState(C0);
  const [D, setD] = useState(D0);
  const BB = Math.abs(B) < 0.1 ? 0.1 : B;
  const info = sinusoidInfo(A, BB, C, D);
  const base = fn === "sin" ? Math.sin : Math.cos;
  const sgn = (x: number) => (x < 0 ? `- ${f2(-x)}` : `+ ${f2(x)}`);

  return (
    <WidgetFrame
      title="Sinusoid explorer"
      controls={
        <>
          <Slider label="A (amplitude)" value={A} min={-4} max={4} step={0.1} onChange={setA} format={(x) => x.toFixed(1)} />
          <Slider label="B (angular frequency)" value={B} min={0.1} max={4} step={0.1} onChange={setB} format={(x) => x.toFixed(1)} />
          <Slider label="C (phase)" value={C} min={-6.3} max={6.3} step={0.1} onChange={setC} format={(x) => x.toFixed(1)} />
          <Slider label="D (midline)" value={D} min={-3} max={3} step={0.1} onChange={setD} format={(x) => x.toFixed(1)} />
        </>
      }
      caption={
        <div className="space-y-1 text-sm">
          <p>
            <Tex tex={`y = ${f2(A)}\\${fn}(${f2(BB)}x ${sgn(-C)}) ${sgn(D)}`} />
          </p>
          <p>
            <Tex
              tex={`\\text{amplitude } ${f2(info.amplitude)},\\quad \\text{period } \\tfrac{2\\pi}{\\lvert B\\rvert} = ${f2(info.period)},\\quad \\text{shift } \\tfrac{C}{B} = ${f2(info.shift)},\\quad \\text{range } [${f2(info.min)}, ${f2(info.max)}]`}
            />
          </p>
          <p className="text-muted">
            Faint curve: plain {fn} x. Dashed lines: midline and the max/min. A negative A flips the wave; C/B slides it right.
          </p>
        </div>
      }
    >
      <Mafs height={300} viewBox={{ x: [-1, 13], y: [-5.5, 5.5] }} pan={false}>
        <Coordinates.Cartesian subdivisions={false} xAxis={{ lines: Math.PI / 2, labels: (x) => { const k = Math.round(x / Math.PI); return Math.abs(x - k * Math.PI) < 1e-6 && k !== 0 ? (k === 1 ? "π" : `${k}π`) : ""; } }} />
        <Plot.OfX y={(x) => base(x)} color="var(--muted, #777)" opacity={0.5} />
        <Line.ThroughPoints point1={[0, info.midline]} point2={[1, info.midline]} color="#888" style="dashed" />
        <Line.ThroughPoints point1={[0, info.max]} point2={[1, info.max]} color="#5FF4D0" style="dashed" opacity={0.5} />
        <Line.ThroughPoints point1={[0, info.min]} point2={[1, info.min]} color="#5FF4D0" style="dashed" opacity={0.5} />
        <Plot.OfX y={(x) => A * base(BB * x - C) + D} color="var(--accent)" weight={2.5} />
      </Mafs>
    </WidgetFrame>
  );
}
