import { useState } from "react";
import { Coordinates, Mafs, Plot, Point, Line } from "mafs";
import { Tex } from "@/components/math/Tex";
import { Segmented, Slider, WidgetFrame } from "./WidgetFrame";

/**
 * Linearization L(x) = f(a) + f′(a)(x − a). Zooming in on (a, f(a)) makes f and L
 * indistinguishable; the error shrinks like (x − a)².
 */
type Preset = {
  key: string;
  label: string;
  tex: string;
  f: (x: number) => number;
  df: (x: number) => number;
  a: number;
  dom?: number;
};

const PRESETS: Preset[] = [
  {
    key: "sqrt",
    label: "√x at 4",
    tex: "\\sqrt x",
    f: Math.sqrt,
    df: (x) => 0.5 / Math.sqrt(x),
    a: 4,
    dom: 0,
  },
  {
    key: "sin",
    label: "sin x at 0",
    tex: "\\sin x",
    f: Math.sin,
    df: Math.cos,
    a: 0,
  },
  { key: "exp", label: "eˣ at 0", tex: "e^x", f: Math.exp, df: Math.exp, a: 0 },
  {
    key: "recip",
    label: "1/x at 1",
    tex: "\\frac1x",
    f: (x) => 1 / x,
    df: (x) => -1 / (x * x),
    a: 1,
    dom: 0,
  },
];

export default function LinearApprox({
  preset: preset0 = "sqrt",
}: {
  preset?: string;
}) {
  const [key, setKey] = useState(
    PRESETS.some((p) => p.key === preset0) ? preset0 : "sqrt",
  );
  const P = PRESETS.find((p) => p.key === key)!;
  const [zoomExp, setZoom] = useState(0);
  const [dx, setDx] = useState(0.5);
  const half = 3 * Math.pow(2, -zoomExp);
  const fa = P.f(P.a);
  const m = P.df(P.a);
  const xq = P.a + dx * half;
  const Lq = fa + m * (xq - P.a);
  const fq = P.dom !== undefined && xq <= P.dom ? NaN : P.f(xq);
  const lo =
    P.dom !== undefined ? Math.max(P.a - half, P.dom + 1e-3) : P.a - half;

  return (
    <WidgetFrame
      title="Linear approximation: zoom in on a tangent line"
      controls={
        <>
          <Segmented
            label="f"
            value={key}
            onChange={setKey}
            options={PRESETS.map((p) => ({ value: p.key, label: p.label }))}
          />
          <Slider
            label="Zoom"
            value={zoomExp}
            min={0}
            max={6}
            step={1}
            onChange={setZoom}
            format={(v) => `×${2 ** v}`}
          />
          <Slider
            label="x − a (fraction of window)"
            value={dx}
            min={-0.95}
            max={0.95}
            step={0.01}
            onChange={setDx}
            format={(v) => (v * half).toFixed(4)}
          />
        </>
      }
      caption={
        <div className="space-y-1 text-sm">
          <p>
            <Tex
              tex={`L(x) = f(a) + f'(a)(x - a) = ${fa.toFixed(3)} + ${m.toFixed(3)}(x - ${P.a})`}
            />
          </p>
          <p>
            <Tex
              tex={`x = ${xq.toFixed(4)}:\\quad f(x) = ${Number.isFinite(fq) ? fq.toFixed(6) : "\\text{undef}"},\\quad L(x) = ${Lq.toFixed(6)},\\quad \\text{error} = ${Number.isFinite(fq) ? Math.abs(fq - Lq).toExponential(2) : "\\text{—}"}`}
            />
          </p>
          <p className="opacity-70">
            Each zoom halves x − a; the error drops by about a factor of 4. That
            is the (x − a)² behavior.
          </p>
        </div>
      }
    >
      <Mafs
        height={280}
        viewBox={{
          x: [P.a - half, P.a + half],
          y: [fa - half, fa + half],
          padding: 0,
        }}
        pan={false}
      >
        <Coordinates.Cartesian
          subdivisions={false}
          xAxis={{ lines: half / 2 }}
          yAxis={{ lines: half / 2 }}
        />
        <Plot.OfX
          y={P.f}
          domain={[lo, P.a + half]}
          color="#F0F0F0"
          weight={2.4}
        />
        <Line.ThroughPoints
          point1={[P.a, fa]}
          point2={[P.a + 1, fa + m]}
          color="#5FF4D0"
        />
        <Point x={P.a} y={fa} color="#5FF4D0" />
        {Number.isFinite(fq) && <Point x={xq} y={fq} color="#F0F0F0" />}
        <Point x={xq} y={Lq} color="#FFD38C" />
      </Mafs>
    </WidgetFrame>
  );
}
