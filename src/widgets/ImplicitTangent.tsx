import { useState } from "react";
import { Coordinates, Mafs, Plot, Line, Point } from "mafs";
import { Tex } from "@/components/math/Tex";
import { Segmented, Slider, WidgetFrame } from "./WidgetFrame";

/**
 * A curve that is not the graph of one function, with the tangent line from implicit
 * differentiation: dy/dx = −F_x / F_y. Where F_y = 0 the tangent is vertical.
 */
type Preset = {
  key: string;
  label: string;
  eq: string;
  dydx: string;
  /** parametrization of the curve, s in [s0, s1] */
  r: (s: number) => [number, number];
  s: [number, number];
  /** another piece of the curve the point does not travel on */
  extra?: [number, number];
  Fx: (x: number, y: number) => number;
  Fy: (x: number, y: number) => number;
  view: { x: [number, number]; y: [number, number] };
};

const PRESETS: Preset[] = [
  {
    key: "circle",
    label: "Circle",
    eq: "x^2 + y^2 = 25",
    dydx: "-\\frac{x}{y}",
    r: (s) => [5 * Math.cos(s), 5 * Math.sin(s)],
    s: [0, 2 * Math.PI],
    Fx: (x) => 2 * x,
    Fy: (_x, y) => 2 * y,
    view: { x: [-7, 7], y: [-6, 6] },
  },
  {
    key: "ellipse",
    label: "Ellipse",
    eq: "x^2 + 4y^2 = 16",
    dydx: "-\\frac{x}{4y}",
    r: (s) => [4 * Math.cos(s), 2 * Math.sin(s)],
    s: [0, 2 * Math.PI],
    Fx: (x) => 2 * x,
    Fy: (_x, y) => 8 * y,
    view: { x: [-6, 6], y: [-4, 4] },
  },
  {
    key: "folium",
    label: "Folium",
    eq: "x^3 + y^3 = 6xy",
    dydx: "\\frac{2y - x^2}{y^2 - 2x}",
    r: (s) => [(6 * s) / (1 + s ** 3), (6 * s * s) / (1 + s ** 3)],
    s: [-0.72, 30],
    extra: [-60, -1.3],
    Fx: (x, y) => 3 * x * x - 6 * y,
    Fy: (x, y) => 3 * y * y - 6 * x,
    view: { x: [-3, 5], y: [-3, 5] },
  },
];

export default function ImplicitTangent({
  preset: preset0 = "circle",
}: {
  preset?: string;
}) {
  const [key, setKey] = useState(
    PRESETS.some((p) => p.key === preset0) ? preset0 : "circle",
  );
  const P = PRESETS.find((p) => p.key === key)!;
  const [t, setT] = useState(0.06);
  const s = P.s[0] + t * (P.s[1] - P.s[0]);
  const [x0, y0] = P.r(s);
  const fx = P.Fx(x0, y0);
  const fy = P.Fy(x0, y0);
  const vertical = Math.abs(fy) < 1e-3 * Math.max(1, Math.abs(fx));
  const m = vertical ? NaN : -fx / fy;
  const singular = Math.abs(fx) < 1e-6 && Math.abs(fy) < 1e-6;

  return (
    <WidgetFrame
      title="Implicit differentiation: tangent to a curve"
      controls={
        <>
          <Segmented
            label="Curve"
            value={key}
            onChange={setKey}
            options={PRESETS.map((p) => ({ value: p.key, label: p.label }))}
          />
          <Slider
            label="Point"
            value={t}
            min={0}
            max={1}
            step={0.001}
            onChange={setT}
            format={() => `(${x0.toFixed(2)}, ${y0.toFixed(2)})`}
          />
        </>
      }
      caption={
        <div className="space-y-1 text-sm">
          <p>
            <Tex
              tex={`${P.eq}\\quad\\Longrightarrow\\quad \\frac{dy}{dx} = ${P.dydx}`}
            />
          </p>
          <p>
            At <Tex tex={`(${x0.toFixed(2)},\\ ${y0.toFixed(2)})`} />:{" "}
            {singular ? (
              "the curve crosses itself here, so there is no single tangent."
            ) : vertical ? (
              <>the denominator is 0, so the tangent is vertical.</>
            ) : (
              <Tex tex={`\\frac{dy}{dx} = ${m.toFixed(3)}`} />
            )}
          </p>
          <p className="opacity-70">
            No single function y = f(x) traces the whole curve, but near most
            points it is locally a graph, and that local function has this
            slope.
          </p>
        </div>
      }
    >
      <Mafs height={300} viewBox={{ ...P.view, padding: 0 }} pan={false}>
        <Coordinates.Cartesian subdivisions={false} />
        <Plot.Parametric xy={P.r} domain={P.s} color="#F0F0F0" weight={2.4} />
        {P.extra && (
          <Plot.Parametric
            xy={P.r}
            domain={P.extra}
            color="#F0F0F0"
            weight={2.4}
          />
        )}
        {!singular &&
          (vertical ? (
            <Line.ThroughPoints
              point1={[x0, y0]}
              point2={[x0, y0 + 1]}
              color="#5FF4D0"
            />
          ) : (
            <Line.ThroughPoints
              point1={[x0, y0]}
              point2={[x0 + 1, y0 + m]}
              color="#5FF4D0"
            />
          ))}
        <Point x={x0} y={y0} color="#5FF4D0" />
      </Mafs>
    </WidgetFrame>
  );
}
