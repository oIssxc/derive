import { useState } from "react";
import { Coordinates, Mafs, Plot, Line, Point } from "mafs";
import { Tex } from "@/components/math/Tex";
import { Segmented, Slider, WidgetFrame } from "./WidgetFrame";

/**
 * f and f′ stacked: the height of f′ at x is the slope of f at x. Where f′ > 0, f rises;
 * where f′ = 0, f has a horizontal tangent.
 */
type Preset = {
  key: string;
  label: string;
  tex: string;
  dtex: string;
  f: (x: number) => number;
  df: (x: number) => number;
  view: { x: [number, number]; y: [number, number] };
  dview: [number, number];
};

const PRESETS: Preset[] = [
  {
    key: "cubic",
    label: "x³ − 3x",
    tex: "x^3 - 3x",
    dtex: "3x^2 - 3",
    f: (x) => x ** 3 - 3 * x,
    df: (x) => 3 * x * x - 3,
    view: { x: [-2.6, 2.6], y: [-4, 4] },
    dview: [-4, 12],
  },
  {
    key: "sin",
    label: "sin x",
    tex: "\\sin x",
    dtex: "\\cos x",
    f: Math.sin,
    df: Math.cos,
    view: { x: [-6.5, 6.5], y: [-1.6, 1.6] },
    dview: [-1.6, 1.6],
  },
  {
    key: "exp",
    label: "eˣ",
    tex: "e^x",
    dtex: "e^x",
    f: Math.exp,
    df: Math.exp,
    view: { x: [-3, 2.2], y: [-0.5, 6] },
    dview: [-0.5, 6],
  },
  {
    key: "ln",
    label: "ln x",
    tex: "\\ln x",
    dtex: "\\frac1x",
    f: Math.log,
    df: (x) => 1 / x,
    view: { x: [-0.3, 5], y: [-3, 2] },
    dview: [-0.5, 5],
  },
  {
    key: "abs",
    label: "|x|",
    tex: "\\lvert x\\rvert",
    dtex: "\\operatorname{sign}(x)",
    f: Math.abs,
    df: (x) => (x > 0 ? 1 : x < 0 ? -1 : NaN),
    view: { x: [-3, 3], y: [-1, 3] },
    dview: [-1.6, 1.6],
  },
  {
    key: "quartic",
    label: "x⁴ − 2x²",
    tex: "x^4 - 2x^2",
    dtex: "4x^3 - 4x",
    f: (x) => x ** 4 - 2 * x * x,
    df: (x) => 4 * x ** 3 - 4 * x,
    view: { x: [-1.9, 1.9], y: [-1.5, 3] },
    dview: [-5, 5],
  },
];

export default function DerivativePlotter({
  preset: preset0 = "cubic",
}: {
  preset?: string;
}) {
  const [key, setKey] = useState(
    PRESETS.some((p) => p.key === preset0) ? preset0 : "cubic",
  );
  const P = PRESETS.find((p) => p.key === key)!;
  const [x0raw, setX0] = useState(0.5);
  const x0 = P.view.x[0] + x0raw * (P.view.x[1] - P.view.x[0]);
  const domainOk = key !== "ln" || x0 > 0;
  const y0 = domainOk ? P.f(x0) : NaN;
  const m = domainOk ? P.df(x0) : NaN;
  const trend = !Number.isFinite(m)
    ? "not differentiable here"
    : Math.abs(m) < 0.02
      ? "horizontal tangent (f′ = 0)"
      : m > 0
        ? "f is increasing (f′ > 0)"
        : "f is decreasing (f′ < 0)";
  const lnDomain: [number, number] | undefined =
    key === "ln" ? [0.01, P.view.x[1]] : undefined;

  return (
    <WidgetFrame
      title="A function and its derivative"
      controls={
        <>
          <Segmented
            label="f(x)"
            value={key}
            onChange={setKey}
            options={PRESETS.map((p) => ({ value: p.key, label: p.label }))}
          />
          <Slider
            label="x"
            value={x0raw}
            min={0.01}
            max={0.99}
            step={0.002}
            onChange={setX0}
            format={() => x0.toFixed(2)}
          />
        </>
      }
      caption={
        <div className="space-y-1 text-sm">
          <p>
            <Tex tex={`f(x) = ${P.tex},\\quad f'(x) = ${P.dtex}`} />
          </p>
          <p>
            At <Tex tex={`x = ${x0.toFixed(2)}`} />: slope of the tangent{" "}
            <Tex
              tex={`= f'(x) = ${Number.isFinite(m) ? m.toFixed(3) : "\\text{undefined}"}`}
            />
            , so {trend}.
          </p>
        </div>
      }
    >
      <div className="space-y-2">
        <Mafs
          height={210}
          viewBox={{ ...P.view, padding: 0 }}
          preserveAspectRatio={false}
          pan={false}
        >
          <Coordinates.Cartesian subdivisions={false} />
          <Plot.OfX y={P.f} domain={lnDomain} color="#F0F0F0" weight={2.4} />
          {Number.isFinite(m) && (
            <Line.ThroughPoints
              point1={[x0, y0]}
              point2={[x0 + 1, y0 + m]}
              color="#5FF4D0"
            />
          )}
          {domainOk && <Point x={x0} y={y0} color="#5FF4D0" />}
        </Mafs>
        <Mafs
          height={150}
          viewBox={{ x: P.view.x, y: P.dview, padding: 0 }}
          preserveAspectRatio={false}
          pan={false}
        >
          <Coordinates.Cartesian subdivisions={false} />
          <Plot.OfX y={P.df} domain={lnDomain} color="#FFD38C" weight={2.4} />
          {Number.isFinite(m) && (
            <Line.Segment point1={[x0, 0]} point2={[x0, m]} color="#5FF4D0" />
          )}
          {Number.isFinite(m) && <Point x={x0} y={m} color="#5FF4D0" />}
        </Mafs>
      </div>
    </WidgetFrame>
  );
}
