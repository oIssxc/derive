import { useState } from "react";
import { Coordinates, Mafs, Plot, Line, Point } from "mafs";
import { Tex } from "@/components/math/Tex";
import { Segmented, Slider, WidgetFrame } from "./WidgetFrame";

/** Secant lines approaching the tangent: slope of the secant = difference quotient. */
type Preset = {
  key: string;
  label: string;
  tex: string;
  f: (x: number) => number;
  df: (x: number) => number;
  a: number;
  range: [number, number];
  view: { x: [number, number]; y: [number, number] };
};

const PRESETS: Preset[] = [
  {
    key: "square",
    label: "x²",
    tex: "x^2",
    f: (x) => x * x,
    df: (x) => 2 * x,
    a: 1,
    range: [-2, 2.5],
    view: { x: [-2.5, 3.5], y: [-1, 7] },
  },
  {
    key: "cube",
    label: "x³ − 2x",
    tex: "x^3 - 2x",
    f: (x) => x ** 3 - 2 * x,
    df: (x) => 3 * x * x - 2,
    a: 1,
    range: [-2, 2],
    view: { x: [-2.5, 2.5], y: [-4, 4] },
  },
  {
    key: "sqrt",
    label: "√x",
    tex: "\\sqrt{x}",
    f: (x) => Math.sqrt(x),
    df: (x) => 0.5 / Math.sqrt(x),
    a: 1,
    range: [0.2, 4],
    view: { x: [-0.5, 5], y: [-0.5, 2.6] },
  },
  {
    key: "sin",
    label: "sin x",
    tex: "\\sin x",
    f: Math.sin,
    df: Math.cos,
    a: 1,
    range: [-3, 3],
    view: { x: [-3.5, 4.5], y: [-1.6, 1.6] },
  },
  {
    key: "exp",
    label: "eˣ",
    tex: "e^x",
    f: Math.exp,
    df: Math.exp,
    a: 0,
    range: [-2, 1.5],
    view: { x: [-3, 2.5], y: [-0.5, 5] },
  },
];

export default function SecantTangent({
  preset: preset0 = "square",
}: {
  preset?: string;
}) {
  const [key, setKey] = useState(
    PRESETS.some((p) => p.key === preset0) ? preset0 : "square",
  );
  const P = PRESETS.find((p) => p.key === key)!;
  const [a, setA] = useState(P.a);
  const [h, setH] = useState(1);
  const hh = Math.abs(h) < 1e-6 ? 1e-6 : h;
  const fa = P.f(a);
  const fah = P.f(a + hh);
  const msec = (fah - fa) / hh;
  const mtan = P.df(a);

  return (
    <WidgetFrame
      title="From secant to tangent"
      controls={
        <>
          <Segmented
            label="Function"
            value={key}
            onChange={(k) => {
              setKey(k);
              const q = PRESETS.find((p) => p.key === k)!;
              setA(q.a);
              setH(1);
            }}
            options={PRESETS.map((p) => ({ value: p.key, label: p.label }))}
          />
          <Slider
            label="Point a"
            value={a}
            min={P.range[0]}
            max={P.range[1] - 0.01}
            step={0.01}
            onChange={setA}
            format={(v) => v.toFixed(2)}
          />
          <Slider
            label="Step h"
            value={h}
            min={-1.5}
            max={1.5}
            step={0.005}
            onChange={setH}
            format={(v) => v.toFixed(3)}
          />
        </>
      }
      caption={
        <div className="space-y-1 text-sm">
          <p>
            Secant slope{" "}
            <Tex
              tex={`\\dfrac{f(a + h) - f(a)}{h} = \\dfrac{${fah.toFixed(4)} - ${fa.toFixed(4)}}{${hh.toFixed(3)}} = ${msec.toFixed(4)}`}
            />
          </p>
          <p>
            Tangent slope{" "}
            <Tex
              tex={`f'(${a.toFixed(2)}) = \\lim_{h\\to0}\\frac{f(a+h) - f(a)}{h} = ${mtan.toFixed(4)}`}
            />{" "}
            for <Tex tex={`f(x) = ${P.tex}`} />. Gap:{" "}
            {Math.abs(msec - mtan).toExponential(2)}.
          </p>
        </div>
      }
    >
      <Mafs
        height={300}
        viewBox={{ ...P.view, padding: 0 }}
        preserveAspectRatio={false}
        pan={false}
      >
        <Coordinates.Cartesian subdivisions={false} />
        <Plot.OfX
          y={P.f}
          domain={key === "sqrt" ? [0, P.view.x[1]] : undefined}
          color="#F0F0F0"
          weight={2.4}
        />
        <Line.ThroughPoints
          point1={[a, fa]}
          point2={[a + 1, fa + mtan]}
          color="#5FF4D0"
          opacity={0.9}
        />
        <Line.ThroughPoints
          point1={[a, fa]}
          point2={[a + hh, fah]}
          color="#FFD38C"
          style="dashed"
        />
        <Point x={a} y={fa} color="#5FF4D0" />
        <Point x={a + hh} y={fah} color="#FFD38C" />
      </Mafs>
    </WidgetFrame>
  );
}
