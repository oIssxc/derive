import { useState } from "react";
import { Coordinates, Mafs, Plot, Point, Line } from "mafs";
import { Tex } from "@/components/math/Tex";
import { Segmented, Slider, WidgetFrame } from "./WidgetFrame";
import { newtonSteps } from "./numeric";

/**
 * Newton's method: follow the tangent line at x_n down to the x-axis to get x_{n+1}.
 * Near a simple root the number of correct digits roughly doubles each step; a bad start
 * (or a root like x^{1/3}) can make it diverge.
 */
type Preset = {
  key: string;
  label: string;
  tex: string;
  f: (x: number) => number;
  df: (x: number) => number;
  x0: number;
  view: { x: [number, number]; y: [number, number] };
  root?: number;
};

const PRESETS: Preset[] = [
  {
    key: "sqrt2",
    label: "x² − 2",
    tex: "x^2 - 2",
    f: (x) => x * x - 2,
    df: (x) => 2 * x,
    x0: 3,
    view: { x: [-0.5, 3.5], y: [-3, 10] },
    root: Math.SQRT2,
  },
  {
    key: "cubic",
    label: "x³ − x − 1",
    tex: "x^3 - x - 1",
    f: (x) => x ** 3 - x - 1,
    df: (x) => 3 * x * x - 1,
    x0: 2,
    view: { x: [-1, 2.6], y: [-3, 8] },
    root: 1.324717957244746,
  },
  {
    key: "cos",
    label: "cos x − x",
    tex: "\\cos x - x",
    f: (x) => Math.cos(x) - x,
    df: (x) => -Math.sin(x) - 1,
    x0: 0,
    view: { x: [-1, 2], y: [-2, 1.5] },
    root: 0.7390851332151607,
  },
  {
    key: "cbrt",
    label: "∛x (fails)",
    tex: "x^{1/3}",
    f: Math.cbrt,
    df: (x) => 1 / (3 * Math.cbrt(x) ** 2),
    x0: 0.5,
    view: { x: [-9, 9], y: [-2.5, 2.5] },
    root: 0,
  },
];

export default function NewtonsMethod({
  preset: preset0 = "sqrt2",
}: {
  preset?: string;
}) {
  const [key, setKey] = useState(
    PRESETS.some((p) => p.key === preset0) ? preset0 : "sqrt2",
  );
  const P = PRESETS.find((p) => p.key === key)!;
  const [x0, setX0] = useState<number | null>(null);
  const start = x0 ?? P.x0;
  const [shown, setShown] = useState(3);
  const steps = newtonSteps(P.f, P.df, start, 8);
  const visible = steps.slice(0, shown);
  const choose = (k: string) => {
    setKey(k);
    setX0(null);
    setShown(3);
  };

  return (
    <WidgetFrame
      title="Newton's method: ride the tangent to the axis"
      controls={
        <>
          <Segmented
            label="f"
            value={key}
            onChange={choose}
            options={PRESETS.map((p) => ({ value: p.key, label: p.label }))}
          />
          <Slider
            label="x₀"
            value={start}
            min={P.view.x[0]}
            max={P.view.x[1]}
            step={0.01}
            onChange={setX0}
            format={(v) => v.toFixed(2)}
          />
          <Slider
            label="Steps shown"
            value={shown}
            min={0}
            max={Math.max(steps.length, 1)}
            step={1}
            onChange={setShown}
            format={(v) => String(v)}
          />
        </>
      }
      caption={
        <div className="space-y-1 text-sm">
          <p>
            <Tex
              tex={`x_{n+1} = x_n - \\frac{f(x_n)}{f'(x_n)},\\qquad f(x) = ${P.tex}`}
            />
          </p>
          <div className="overflow-x-auto">
            <table className="font-mono text-xs">
              <thead>
                <tr className="opacity-70">
                  <th className="pr-4 text-left">n</th>
                  <th className="pr-4 text-left">xₙ</th>
                  <th className="pr-4 text-left">f(xₙ)</th>
                  {P.root !== undefined && <th className="text-left">error</th>}
                </tr>
              </thead>
              <tbody>
                {[
                  ...visible.map((s) => s.x),
                  ...(visible.length
                    ? [visible[visible.length - 1]!.next]
                    : [start]),
                ].map((x, n) => (
                  <tr key={n}>
                    <td className="pr-4">{n}</td>
                    <td className="pr-4">{x.toFixed(12)}</td>
                    <td className="pr-4">{P.f(x).toExponential(3)}</td>
                    {P.root !== undefined && (
                      <td>{Math.abs(x - P.root).toExponential(2)}</td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {steps.length === 0 && (
            <p>
              f′(x₀) = 0: the tangent is horizontal and never reaches the axis.
              Pick another start.
            </p>
          )}
        </div>
      }
    >
      <Mafs
        height={280}
        viewBox={{ ...P.view, padding: 0 }}
        preserveAspectRatio={false}
        pan={false}
      >
        <Coordinates.Cartesian subdivisions={false} />
        <Plot.OfX y={P.f} color="#F0F0F0" weight={2.4} />
        {visible.map((s) => (
          <g key={s.n}>
            <Line.Segment
              point1={[s.x, 0]}
              point2={[s.x, s.fx]}
              color="#FFD38C"
              opacity={0.6}
              style="dashed"
            />
            <Line.Segment
              point1={[s.x, s.fx]}
              point2={[s.next, 0]}
              color="#5FF4D0"
            />
            <Point x={s.x} y={s.fx} color="#5FF4D0" />
          </g>
        ))}
        <Point x={start} y={0} color="#FFD38C" />
        {visible.length > 0 && (
          <Point x={visible[visible.length - 1]!.next} y={0} color="#F79BD3" />
        )}
      </Mafs>
    </WidgetFrame>
  );
}
