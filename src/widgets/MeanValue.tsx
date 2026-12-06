import { useState } from "react";
import { Coordinates, Mafs, Plot, Line, Point } from "mafs";
import { Tex } from "@/components/math/Tex";
import { Segmented, Slider, WidgetFrame } from "./WidgetFrame";
import { mvtPoints } from "./numeric";

/**
 * Mean Value Theorem: somewhere between a and b the tangent is parallel to the secant.
 * Slide c until the tangent's slope matches the average rate of change.
 */
type Preset = {
  key: string;
  label: string;
  tex: string;
  f: (x: number) => number;
  df: (x: number) => number;
  a: number;
  b: number;
  y: [number, number];
};

const PRESETS: Preset[] = [
  {
    key: "cubic",
    label: "x³ − x on [0, 2]",
    tex: "x^3 - x",
    f: (x) => x ** 3 - x,
    df: (x) => 3 * x * x - 1,
    a: 0,
    b: 2,
    y: [-1, 6.5],
  },
  {
    key: "sqrt",
    label: "√x on [0, 4]",
    tex: "\\sqrt x",
    f: (x) => Math.sqrt(Math.max(x, 0)),
    df: (x) => 0.5 / Math.sqrt(x),
    a: 0,
    b: 4,
    y: [-0.5, 2.6],
  },
  {
    key: "sin",
    label: "sin x on [0, π]",
    tex: "\\sin x",
    f: Math.sin,
    df: Math.cos,
    a: 0,
    b: Math.PI,
    y: [-0.4, 1.4],
  },
  {
    key: "wave",
    label: "x + sin 3x on [0, 4]",
    tex: "x + \\sin 3x",
    f: (x) => x + Math.sin(3 * x),
    df: (x) => 1 + 3 * Math.cos(3 * x),
    a: 0,
    b: 4,
    y: [-0.5, 5],
  },
];

export default function MeanValue({
  preset: preset0 = "cubic",
}: {
  preset?: string;
}) {
  const [key, setKey] = useState(
    PRESETS.some((p) => p.key === preset0) ? preset0 : "cubic",
  );
  const P = PRESETS.find((p) => p.key === key)!;
  const [t, setT] = useState(0.3);
  const c = P.a + 0.01 + t * (P.b - P.a - 0.02);
  const fa = P.f(P.a);
  const fb = P.f(P.b);
  const avg = (fb - fa) / (P.b - P.a);
  const m = P.df(c);
  const fc = P.f(c);
  const match = Math.abs(m - avg) < 0.03 * Math.max(1, Math.abs(avg));
  const cs = mvtPoints(P.df, avg, P.a, P.b);
  const pad = 0.15 * (P.b - P.a);

  return (
    <WidgetFrame
      title="Mean Value Theorem: a tangent parallel to the secant"
      controls={
        <>
          <Segmented
            label="f"
            value={key}
            onChange={setKey}
            options={PRESETS.map((p) => ({ value: p.key, label: p.label }))}
          />
          <Slider
            label="c"
            value={t}
            min={0}
            max={1}
            step={0.001}
            onChange={setT}
            format={() => c.toFixed(3)}
          />
        </>
      }
      caption={
        <div className="space-y-1 text-sm">
          <p>
            <Tex
              tex={`\\frac{f(b) - f(a)}{b - a} = \\frac{${fb.toFixed(3)} - ${fa.toFixed(3)}}{${(P.b - P.a).toFixed(3)}} = ${avg.toFixed(3)},\\qquad f'(c) = ${m.toFixed(3)}`}
            />
          </p>
          <p>
            {match ? (
              <strong className="text-[var(--accent)]">
                Parallel: this c works.
              </strong>
            ) : (
              "Slide c until the tangent (teal) is parallel to the secant (gold)."
            )}{" "}
            <span className="opacity-70">
              The theorem promises at least one; here there{" "}
              {cs.length === 1 ? "is" : "are"} {cs.length}: c ≈{" "}
              {cs.map((v) => v.toFixed(3)).join(", ")}.
            </span>
          </p>
        </div>
      }
    >
      <Mafs
        height={280}
        viewBox={{ x: [P.a - pad, P.b + pad], y: P.y, padding: 0 }}
        preserveAspectRatio={false}
        pan={false}
      >
        <Coordinates.Cartesian subdivisions={false} />
        <Plot.OfX y={P.f} domain={[P.a, P.b]} color="#F0F0F0" weight={2.4} />
        <Line.ThroughPoints
          point1={[P.a, fa]}
          point2={[P.b, fb]}
          color="#FFD38C"
          opacity={0.8}
        />
        <Line.ThroughPoints
          point1={[c, fc]}
          point2={[c + 1, fc + m]}
          color={match ? "#7CFF8A" : "#5FF4D0"}
        />
        <Point x={P.a} y={fa} color="#FFD38C" />
        <Point x={P.b} y={fb} color="#FFD38C" />
        <Point x={c} y={fc} color="#5FF4D0" />
      </Mafs>
    </WidgetFrame>
  );
}
