import { useMemo, useState } from "react";
import { Coordinates, Mafs, Plot, Line, Point, Polygon } from "mafs";
import { Tex } from "@/components/math/Tex";
import { Segmented, Slider, WidgetFrame } from "./WidgetFrame";
import { bisect } from "./numeric";

/**
 * Intermediate Value Theorem and bisection. Pick a target value N between f(a) and f(b);
 * each bisection step halves the interval that must contain a solution of f(x) = N.
 */
type Preset = {
  key: string;
  label: string;
  tex: string;
  f: (x: number) => number;
  a: number;
  b: number;
  view: { x: [number, number]; y: [number, number] };
};

const PRESETS: Preset[] = [
  {
    key: "cubic",
    label: "x³ + x − 1",
    tex: "x^3 + x - 1",
    f: (x) => x ** 3 + x - 1,
    a: 0,
    b: 1,
    view: { x: [-0.3, 1.3], y: [-1.5, 1.5] },
  },
  {
    key: "cos",
    label: "cos x − x",
    tex: "\\cos x - x",
    f: (x) => Math.cos(x) - x,
    a: 0,
    b: Math.PI / 2,
    view: { x: [-0.3, 1.9], y: [-1.8, 1.3] },
  },
  {
    key: "sqrt2",
    label: "x² − 2",
    tex: "x^2 - 2",
    f: (x) => x * x - 2,
    a: 1,
    b: 2,
    view: { x: [0.7, 2.3], y: [-1.5, 2.5] },
  },
  {
    key: "quintic",
    label: "x⁵ − 3x + 1",
    tex: "x^5 - 3x + 1",
    f: (x) => x ** 5 - 3 * x + 1,
    a: 0,
    b: 1,
    view: { x: [-0.3, 1.4], y: [-1.6, 1.6] },
  },
];

export default function IvtBisection({
  preset: preset0 = "cubic",
}: {
  preset?: string;
}) {
  const [key, setKey] = useState(
    PRESETS.some((p) => p.key === preset0) ? preset0 : "cubic",
  );
  const P = PRESETS.find((p) => p.key === key)!;
  const fa = P.f(P.a);
  const fb = P.f(P.b);
  const [t, setT] = useState(0.5); // N = fa + t (fb − fa)
  const [steps, setSteps] = useState(0);
  // At the default slider position aim for N = 0 (a root) whenever there is a sign change.
  const N = Math.abs(t - 0.5) < 1e-9 && fa * fb < 0 ? 0 : fa + t * (fb - fa);
  const hist = useMemo(
    () => bisect((x) => P.f(x) - N, P.a, P.b, steps),
    [P, N, steps],
  );
  const cur = hist[hist.length - 1]!;
  const [y0, y1] = P.view.y;

  return (
    <WidgetFrame
      title="Intermediate Value Theorem · bisection"
      controls={
        <>
          <Segmented
            label="Function"
            value={key}
            onChange={(k) => {
              setKey(k);
              setSteps(0);
              setT(0.5);
            }}
            options={PRESETS.map((p) => ({ value: p.key, label: p.label }))}
          />
          <Slider
            label="Target N"
            value={t}
            min={0.02}
            max={0.98}
            step={0.01}
            onChange={(v) => {
              setT(v);
              setSteps(0);
            }}
            format={() => N.toFixed(3)}
          />
          <Slider
            label="Bisection steps"
            value={steps}
            min={0}
            max={16}
            step={1}
            onChange={setSteps}
          />
        </>
      }
      caption={
        <div className="space-y-1 text-sm">
          <p>
            <Tex tex={`f(x) = ${P.tex}`} /> is continuous on{" "}
            <Tex tex={`[${P.a.toFixed(2)}, ${P.b.toFixed(2)}]`} /> with{" "}
            <Tex tex={`f(a) = ${fa.toFixed(3)}`} /> and{" "}
            <Tex tex={`f(b) = ${fb.toFixed(3)}`} />. Every <Tex tex="N" /> in
            between is hit: some <Tex tex="c" /> has{" "}
            <Tex tex={`f(c) = ${N.toFixed(3)}`} />.
          </p>
          <p>
            After {steps} step{steps === 1 ? "" : "s"}:{" "}
            <Tex tex={`c \\in [${cur.lo.toFixed(6)}, ${cur.hi.toFixed(6)}]`} />,
            width <Tex tex={`${(cur.hi - cur.lo).toExponential(2)}`} />, best
            guess <Tex tex={`c \\approx ${cur.mid.toFixed(6)}`} />.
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
        <Polygon
          points={[
            [cur.lo, y0],
            [cur.hi, y0],
            [cur.hi, y1],
            [cur.lo, y1],
          ]}
          color="#5FF4D0"
          fillOpacity={0.12}
          strokeOpacity={0.4}
        />
        <Coordinates.Cartesian subdivisions={false} />
        <Line.ThroughPoints
          point1={[0, N]}
          point2={[1, N]}
          color="#FFD38C"
          style="dashed"
        />
        <Plot.OfX y={P.f} color="#F0F0F0" weight={2.4} />
        <Point x={P.a} y={fa} color="#7ED6FF" />
        <Point x={P.b} y={fb} color="#7ED6FF" />
        {steps > 0 && <Point x={cur.mid} y={P.f(cur.mid)} color="#5FF4D0" />}
      </Mafs>
    </WidgetFrame>
  );
}
