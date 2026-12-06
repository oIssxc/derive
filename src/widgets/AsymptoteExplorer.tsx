import { useState } from "react";
import { Coordinates, Mafs, Plot, Line, Point } from "mafs";
import { Tex } from "@/components/math/Tex";
import { Segmented, WidgetFrame } from "./WidgetFrame";

/** Vertical, horizontal and slant asymptotes of rational functions, with holes. */
type Preset = {
  key: string;
  label: string;
  tex: string;
  f: (x: number) => number;
  vas: number[];
  ha?: number;
  slant?: { m: number; b: number; tex: string };
  holes?: [number, number][];
  note: string;
};

const PRESETS: Preset[] = [
  {
    key: "basic",
    label: "(2x+1)/(x−1)",
    tex: "\\dfrac{2x + 1}{x - 1}",
    f: (x) => (2 * x + 1) / (x - 1),
    vas: [1],
    ha: 2,
    note: "Equal degrees: horizontal asymptote at the ratio of leading coefficients, y = 2. The denominator is 0 at x = 1 and the numerator is not, so x = 1 is vertical.",
  },
  {
    key: "hole",
    label: "(x²−4)/(x²−x−2)",
    tex: "\\dfrac{x^2 - 4}{x^2 - x - 2}",
    f: (x) => (x * x - 4) / (x * x - x - 2),
    vas: [-1],
    ha: 1,
    holes: [[2, 4 / 3]],
    note: "The factor (x − 2) cancels, leaving a hole at (2, 4/3). Only x = −1 is a vertical asymptote.",
  },
  {
    key: "zero",
    label: "x/(x²+1)",
    tex: "\\dfrac{x}{x^2 + 1}",
    f: (x) => x / (x * x + 1),
    vas: [],
    ha: 0,
    note: "Bottom-heavy: y = 0 is the horizontal asymptote. The denominator is never 0, so there is no vertical asymptote. The graph crosses its horizontal asymptote at x = 0.",
  },
  {
    key: "slant",
    label: "(x²+1)/(x−1)",
    tex: "\\dfrac{x^2 + 1}{x - 1}",
    f: (x) => (x * x + 1) / (x - 1),
    vas: [1],
    slant: { m: 1, b: 1, tex: "y = x + 1" },
    note: "Degree of the top is one more than the bottom: long division gives x + 1 + 2/(x − 1), so the graph hugs the slant line y = x + 1.",
  },
  {
    key: "two",
    label: "3x²/(x²−4)",
    tex: "\\dfrac{3x^2}{x^2 - 4}",
    f: (x) => (3 * x * x) / (x * x - 4),
    vas: [-2, 2],
    ha: 3,
    note: "Two vertical asymptotes, x = ±2, and a horizontal asymptote y = 3.",
  },
];

/** Split [-6, 6] at the vertical asymptotes so the plot never joins across a blow-up. */
function segments(vas: number[]): [number, number][] {
  const cuts = [-6, ...[...vas].sort((a, b) => a - b), 6];
  const out: [number, number][] = [];
  for (let i = 0; i < cuts.length - 1; i++)
    out.push([
      cuts[i]! + (i ? 1e-4 : 0),
      cuts[i + 1]! - (i < cuts.length - 2 ? 1e-4 : 0),
    ]);
  return out;
}

export default function AsymptoteExplorer({
  preset: preset0 = "basic",
}: {
  preset?: string;
}) {
  const [key, setKey] = useState(
    PRESETS.some((p) => p.key === preset0) ? preset0 : "basic",
  );
  const P = PRESETS.find((p) => p.key === key)!;
  return (
    <WidgetFrame
      title="Asymptotes"
      controls={
        <Segmented
          label="Function"
          value={key}
          onChange={setKey}
          options={PRESETS.map((p) => ({ value: p.key, label: p.label }))}
        />
      }
      caption={
        <div className="space-y-1 text-sm">
          <p>
            <Tex tex={`f(x) = ${P.tex}`} />.{" "}
            {P.vas.length > 0 && (
              <span className="text-pink">
                Vertical:{" "}
                <Tex tex={P.vas.map((a) => `x = ${a}`).join(",\\ ")} />.{" "}
              </span>
            )}
            {P.ha !== undefined && (
              <span className="text-[#FFD38C]">
                Horizontal: <Tex tex={`y = ${P.ha}`} />.{" "}
              </span>
            )}
            {P.slant && (
              <span className="text-[#FFD38C]">
                Slant: <Tex tex={P.slant.tex} />.{" "}
              </span>
            )}
          </p>
          <p className="text-muted">{P.note}</p>
        </div>
      }
    >
      <Mafs
        height={300}
        viewBox={{ x: [-6, 6], y: [-6, 8], padding: 0 }}
        preserveAspectRatio={false}
        pan={false}
      >
        <Coordinates.Cartesian subdivisions={false} />
        {P.vas.map((a) => (
          <Line.ThroughPoints
            key={a}
            point1={[a, 0]}
            point2={[a, 1]}
            color="#FF8CC6"
            style="dashed"
            opacity={0.8}
          />
        ))}
        {P.ha !== undefined && (
          <Line.ThroughPoints
            point1={[0, P.ha]}
            point2={[1, P.ha]}
            color="#FFD38C"
            style="dashed"
            opacity={0.8}
          />
        )}
        {P.slant && (
          <Line.ThroughPoints
            point1={[0, P.slant.b]}
            point2={[1, P.slant.m + P.slant.b]}
            color="#FFD38C"
            style="dashed"
            opacity={0.8}
          />
        )}
        {segments(P.vas).map(([lo, hi]) => (
          <Plot.OfX
            key={lo}
            y={P.f}
            domain={[lo, hi]}
            color="#F0F0F0"
            weight={2.4}
          />
        ))}
        {P.holes?.map(([hx, hy]) => (
          <Point
            key={hx}
            x={hx}
            y={hy}
            color="#0b0b0d"
            svgCircleProps={{ stroke: "#F0F0F0", strokeWidth: 2 }}
          />
        ))}
      </Mafs>
    </WidgetFrame>
  );
}
