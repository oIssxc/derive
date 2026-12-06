import { useState } from "react";
import { Coordinates, Mafs, Plot } from "mafs";
import { Tex } from "@/components/math/Tex";
import { Segmented, WidgetFrame } from "./WidgetFrame";

const EXAMPLES = {
  distinct: {
    label: "Distinct linear",
    whole: "\\frac{5x+1}{(x-1)(x+2)}",
    parts: ["\\frac{2}{x-1}", "\\frac{3}{x+2}"],
    f: (x: number) => (5 * x + 1) / ((x - 1) * (x + 2)),
    g: [(x: number) => 2 / (x - 1), (x: number) => 3 / (x + 2)],
  },
  repeated: {
    label: "Repeated linear",
    whole: "\\frac{x+3}{(x-1)^2}",
    parts: ["\\frac{1}{x-1}", "\\frac{4}{(x-1)^2}"],
    f: (x: number) => (x + 3) / (x - 1) ** 2,
    g: [(x: number) => 1 / (x - 1), (x: number) => 4 / (x - 1) ** 2],
  },
  quadratic: {
    label: "Irreducible quadratic",
    whole: "\\frac{2x^2+x+1}{(x+1)(x^2+1)}",
    parts: ["\\frac{1}{x+1}", "\\frac{x}{x^2+1}"],
    f: (x: number) => (2 * x * x + x + 1) / ((x + 1) * (x * x + 1)),
    g: [(x: number) => 1 / (x + 1), (x: number) => x / (x * x + 1)],
  },
};
type Key = keyof typeof EXAMPLES;
const COLORS = ["#D38CFF", "#7ED6FF"];

/** A rational function is literally the sum of its partial fractions: see the curves add up. */
export default function PartialFractionsPlot() {
  const [k, setK] = useState<Key>("distinct");
  const E = EXAMPLES[k];
  return (
    <WidgetFrame
      title="Partial fractions add up"
      controls={
        <Segmented
          label="Case"
          value={k}
          onChange={setK}
          options={(Object.keys(EXAMPLES) as Key[]).map((key) => ({
            value: key,
            label: EXAMPLES[key].label,
          }))}
        />
      }
      caption={
        <div className="text-sm">
          <Tex
            tex={`\\color{#F0F0F0}{${E.whole}} = \\color{${COLORS[0]}}{${E.parts[0]}} + \\color{${COLORS[1]}}{${E.parts[1]}}`}
            display
          />
          <p>
            The white curve is the original function; the colored curves are the
            pieces. At every x the white height is the sum of the colored
            heights, and each piece is easy to integrate on its own.
          </p>
        </div>
      }
    >
      <Mafs
        height={280}
        viewBox={{ x: [-4, 4], y: [-6, 6] }}
        preserveAspectRatio={false}
        pan={false}
      >
        <Coordinates.Cartesian subdivisions={false} />
        {E.g.map((g, i) => (
          <Plot.OfX
            key={i}
            y={g}
            color={COLORS[i]}
            weight={1.8}
            style="dashed"
          />
        ))}
        <Plot.OfX y={E.f} color="#F0F0F0" weight={2.6} />
      </Mafs>
    </WidgetFrame>
  );
}
