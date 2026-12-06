import { useMemo, useState } from "react";
import { Coordinates, Mafs, Plot, Point, Polygon } from "mafs";
import { Tex } from "@/components/math/Tex";
import { Segmented, WidgetFrame } from "./WidgetFrame";
import { signChanges, signIntervals } from "./numeric";

/**
 * Curve sketching in one picture: where f′ > 0 the curve rises (teal band), where f′ < 0 it
 * falls (pink band); where f″ > 0 it is concave up (shaded), f″ < 0 concave down. Local extrema
 * sit where f′ changes sign, inflection points where f″ changes sign.
 */
type Preset = {
  key: string;
  label: string;
  tex: string;
  d1: string;
  d2: string;
  f: (x: number) => number;
  df: (x: number) => number;
  d2f: (x: number) => number;
  x: [number, number];
  y: [number, number];
};

const PRESETS: Preset[] = [
  {
    key: "cubic",
    label: "x³ − 3x",
    tex: "x^3 - 3x",
    d1: "3x^2 - 3",
    d2: "6x",
    f: (x) => x ** 3 - 3 * x,
    df: (x) => 3 * x * x - 3,
    d2f: (x) => 6 * x,
    x: [-2.5, 2.5],
    y: [-4, 4],
  },
  {
    key: "quartic",
    label: "x⁴ − 4x³",
    tex: "x^4 - 4x^3",
    d1: "4x^2(x - 3)",
    d2: "12x(x - 2)",
    f: (x) => x ** 4 - 4 * x ** 3,
    df: (x) => 4 * x * x * (x - 3),
    d2f: (x) => 12 * x * (x - 2),
    x: [-1.5, 4.5],
    y: [-30, 12],
  },
  {
    key: "gauss",
    label: "e^(−x²/2)",
    tex: "e^{-x^2/2}",
    d1: "-xe^{-x^2/2}",
    d2: "(x^2 - 1)e^{-x^2/2}",
    f: (x) => Math.exp((-x * x) / 2),
    df: (x) => -x * Math.exp((-x * x) / 2),
    d2f: (x) => (x * x - 1) * Math.exp((-x * x) / 2),
    x: [-3.5, 3.5],
    y: [-0.3, 1.3],
  },
  {
    key: "rational",
    label: "x/(x² + 1)",
    tex: "\\frac{x}{x^2 + 1}",
    d1: "\\frac{1 - x^2}{(x^2 + 1)^2}",
    d2: "\\frac{2x(x^2 - 3)}{(x^2 + 1)^3}",
    f: (x) => x / (x * x + 1),
    df: (x) => (1 - x * x) / (x * x + 1) ** 2,
    d2f: (x) => (2 * x * (x * x - 3)) / (x * x + 1) ** 3,
    x: [-5, 5],
    y: [-0.8, 0.8],
  },
  {
    key: "xlnx",
    label: "x ln x",
    tex: "x\\ln x",
    d1: "\\ln x + 1",
    d2: "\\frac1x",
    f: (x) => (x > 0 ? x * Math.log(x) : NaN),
    df: (x) => (x > 0 ? Math.log(x) + 1 : NaN),
    d2f: (x) => (x > 0 ? 1 / x : NaN),
    x: [0.001, 3],
    y: [-0.6, 3],
  },
];

const fmt = (v: number) => (Math.abs(v) < 5e-4 ? "0" : v.toFixed(3));

export default function CurveAnatomy({
  preset: preset0 = "cubic",
}: {
  preset?: string;
}) {
  const [key, setKey] = useState(
    PRESETS.some((p) => p.key === preset0) ? preset0 : "cubic",
  );
  const P = PRESETS.find((p) => p.key === key)!;
  const [a, b] = P.x;
  const { crit, infl, mono, conc } = useMemo(() => {
    const crit = signChanges(P.df, a, b);
    const infl = signChanges(P.d2f, a, b);
    return {
      crit,
      infl,
      mono: signIntervals(P.df, a, b, crit),
      conc: signIntervals(P.d2f, a, b, infl),
    };
  }, [P, a, b]);
  const [ylo, yhi] = P.y;
  const band = (yhi - ylo) * 0.035;

  return (
    <WidgetFrame
      title="Curve sketching: what f′ and f″ say about the shape"
      controls={
        <Segmented
          label="f"
          value={key}
          onChange={setKey}
          options={PRESETS.map((p) => ({ value: p.key, label: p.label }))}
        />
      }
      caption={
        <div className="space-y-1 text-sm">
          <p>
            <Tex
              tex={`f(x) = ${P.tex},\\quad f'(x) = ${P.d1},\\quad f''(x) = ${P.d2}`}
            />
          </p>
          <p>
            <span className="text-[#5FF4D0]">■</span> rising (f′ &gt; 0){" "}
            <span className="ml-2 text-[#F79BD3]">■</span> falling (f′ &lt; 0){" "}
            <span className="ml-2 opacity-80">
              shaded: concave up (f″ &gt; 0)
            </span>
          </p>
          <p>
            Local extrema at x ≈{" "}
            {crit.length ? crit.map(fmt).join(", ") : "none"}; inflection points
            at x ≈ {infl.length ? infl.map(fmt).join(", ") : "none"}.
          </p>
        </div>
      }
    >
      <Mafs
        height={300}
        viewBox={{ x: P.x, y: P.y, padding: 0 }}
        preserveAspectRatio={false}
        pan={false}
      >
        {conc
          .filter((iv) => iv.sign > 0)
          .map((iv) => (
            <Polygon
              key={`c${iv.lo}`}
              points={[
                [iv.lo, ylo],
                [iv.hi, ylo],
                [iv.hi, yhi],
                [iv.lo, yhi],
              ]}
              color="#FFD38C"
              fillOpacity={0.08}
              strokeOpacity={0}
            />
          ))}
        <Coordinates.Cartesian subdivisions={false} />
        {mono.map((iv) => (
          <Polygon
            key={`m${iv.lo}`}
            points={[
              [iv.lo, ylo],
              [iv.hi, ylo],
              [iv.hi, ylo + band],
              [iv.lo, ylo + band],
            ]}
            color={iv.sign > 0 ? "#5FF4D0" : "#F79BD3"}
            fillOpacity={0.7}
            strokeOpacity={0}
          />
        ))}
        <Plot.OfX y={P.f} domain={P.x} color="#F0F0F0" weight={2.6} />
        {crit.map((c) => (
          <Point
            key={`p${c}`}
            x={c}
            y={P.f(c)}
            color={P.d2f(c) < 0 ? "#5FF4D0" : "#F79BD3"}
          />
        ))}
        {infl.map((c) => (
          <Point key={`i${c}`} x={c} y={P.f(c)} color="#FFD38C" />
        ))}
      </Mafs>
    </WidgetFrame>
  );
}
