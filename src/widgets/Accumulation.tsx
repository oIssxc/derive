import { useMemo, useState } from "react";
import { Coordinates, Mafs, Plot, Point, Polygon, Line } from "mafs";
import { Tex } from "@/components/math/Tex";
import { Segmented, Slider, WidgetFrame } from "./WidgetFrame";
import { cumulativeIntegral } from "./numeric";

/**
 * The accumulation function g(x) = ∫_a^x f(t) dt. Top: the signed area under f from a to x.
 * Bottom: g itself. Its slope at x is the height f(x) (FTC part 1); its value is the net area.
 */
type Preset = {
  key: string;
  label: string;
  tex: string;
  f: (t: number) => number;
  a: number;
  x: [number, number];
  y: [number, number];
  gy: [number, number];
};

const PRESETS: Preset[] = [
  {
    key: "line",
    label: "t",
    tex: "t",
    f: (t) => t,
    a: 0,
    x: [-0.3, 3],
    y: [-0.5, 3.2],
    gy: [-0.5, 4.8],
  },
  {
    key: "wave",
    label: "sin t",
    tex: "\\sin t",
    f: Math.sin,
    a: 0,
    x: [-0.3, 2 * Math.PI + 0.3],
    y: [-1.3, 1.3],
    gy: [-0.5, 2.4],
  },
  {
    key: "cubic",
    label: "t² − 2t",
    tex: "t^2 - 2t",
    f: (t) => t * t - 2 * t,
    a: 0,
    x: [-0.3, 3.4],
    y: [-1.5, 4],
    gy: [-1.8, 1.2],
  },
  {
    key: "flow",
    label: "flow rate",
    tex: "3e^{-t/2}",
    f: (t) => 3 * Math.exp(-t / 2),
    a: 0,
    x: [-0.3, 8],
    y: [-0.3, 3.3],
    gy: [-0.5, 6.5],
  },
];

export default function Accumulation({
  preset: preset0 = "wave",
  average = false,
}: {
  preset?: string;
  average?: boolean;
}) {
  const [key, setKey] = useState(
    PRESETS.some((p) => p.key === preset0) ? preset0 : "wave",
  );
  const P = PRESETS.find((p) => p.key === key)!;
  const [t, setT] = useState(0.55);
  const xmax = P.x[1] - 0.3;
  const x = P.a + t * (xmax - P.a);
  const table = useMemo(
    () => cumulativeIntegral(P.f, P.a, xmax, 600),
    [P, xmax],
  );
  const g = (s: number) => {
    if (s <= P.a) return 0;
    const i = Math.min(
      table.length - 1,
      Math.max(0, Math.round(((s - P.a) / (xmax - P.a)) * (table.length - 1))),
    );
    return table[i] ?? 0;
  };
  const gx = g(x);
  const fx = P.f(x);
  const avg = x > P.a ? gx / (x - P.a) : fx;

  const area: [number, number][] = [];
  const N = 80;
  for (let i = 0; i <= N; i++) {
    const s = P.a + ((x - P.a) * i) / N;
    area.push([s, P.f(s)]);
  }
  area.push([x, 0], [P.a, 0]);

  return (
    <WidgetFrame
      title={
        average
          ? "Average value: the rectangle with the same area"
          : "Accumulation: g(x) = ∫ f, and g′ = f"
      }
      controls={
        <>
          <Segmented
            label="f(t)"
            value={key}
            onChange={setKey}
            options={PRESETS.map((p) => ({ value: p.key, label: p.label }))}
          />
          <Slider
            label="x"
            value={t}
            min={0}
            max={1}
            step={0.002}
            onChange={setT}
            format={() => x.toFixed(2)}
          />
        </>
      }
      caption={
        <div className="space-y-1 text-sm">
          <p>
            <Tex
              tex={`g(x) = \\int_{${P.a}}^{x} ${P.tex}\\,dt,\\qquad g(${x.toFixed(2)}) = ${gx.toFixed(3)}`}
            />
          </p>
          {average ? (
            <p>
              <Tex
                tex={`f_{\\text{avg}} = \\frac{1}{x - ${P.a}}\\int_{${P.a}}^{x} f = ${avg.toFixed(3)}`}
              />
              : the gold rectangle on <Tex tex={`[${P.a}, ${x.toFixed(2)}]`} />{" "}
              has the same signed area as the region.
            </p>
          ) : (
            <p>
              Slope of <Tex tex="g" /> at <Tex tex="x" /> ={" "}
              <Tex tex={`f(x) = ${fx.toFixed(3)}`} />. Where <Tex tex="f > 0" />
              , <Tex tex="g" /> rises; where <Tex tex="f < 0" />, the area
              counts negative and <Tex tex="g" /> falls.
            </p>
          )}
        </div>
      }
    >
      <div className="space-y-2">
        <Mafs
          height={210}
          viewBox={{ x: P.x, y: P.y, padding: 0 }}
          preserveAspectRatio={false}
          pan={false}
        >
          <Coordinates.Cartesian subdivisions={false} />
          {x > P.a && (
            <Polygon
              points={area}
              color="#5FF4D0"
              fillOpacity={0.22}
              strokeOpacity={0}
            />
          )}
          {average && x > P.a && (
            <Polygon
              points={[
                [P.a, 0],
                [x, 0],
                [x, avg],
                [P.a, avg],
              ]}
              color="#FFD38C"
              fillOpacity={0.12}
              weight={1.5}
            />
          )}
          <Plot.OfX
            y={P.f}
            domain={[P.x[0], P.x[1]]}
            color="#F0F0F0"
            weight={2.4}
          />
          <Point x={x} y={fx} color="#5FF4D0" />
        </Mafs>
        {!average && (
          <Mafs
            height={160}
            viewBox={{ x: P.x, y: P.gy, padding: 0 }}
            preserveAspectRatio={false}
            pan={false}
          >
            <Coordinates.Cartesian subdivisions={false} />
            <Plot.OfX y={g} domain={[P.a, xmax]} color="#FFD38C" weight={2.4} />
            <Line.ThroughPoints
              point1={[x, gx]}
              point2={[x + 1, gx + fx]}
              color="#5FF4D0"
              opacity={0.7}
            />
            <Point x={x} y={gx} color="#FFD38C" />
          </Mafs>
        )}
      </div>
    </WidgetFrame>
  );
}
