import { useMemo, useState } from "react";
import { Coordinates, Mafs, Plot, Point, Line, Polygon } from "mafs";
import { Tex } from "@/components/math/Tex";
import { Segmented, Slider, WidgetFrame } from "./WidgetFrame";

/**
 * Limits, two ways:
 *  - "approach": slide x toward a from both sides and watch f(x) in a table.
 *  - "epsilon-delta": choose ε, then find a δ that keeps the graph inside the ε-band.
 */
type Preset = {
  key: string;
  label: string;
  tex: string;
  a: number;
  f: (x: number) => number;
  L: number | null; // null: limit does not exist (finite)
  note: string;
  view: { x: [number, number]; y: [number, number] };
  hole?: boolean;
  /** δ that works for a given ε (for the ε-δ mode), when the limit exists. */
  delta?: (eps: number) => number;
};

const PRESETS: Preset[] = [
  {
    key: "hole",
    label: "(x²−1)/(x−1)",
    tex: "\\dfrac{x^2 - 1}{x - 1}",
    a: 1,
    f: (x) => (x * x - 1) / (x - 1),
    L: 2,
    hole: true,
    note: "f(1) is undefined (0/0), but the values close to x = 1 head to 2. A limit only cares about nearby x, never x = a itself.",
    view: { x: [-1, 3], y: [-0.5, 4] },
    delta: (e) => e,
  },
  {
    key: "sinc",
    label: "sin x / x",
    tex: "\\dfrac{\\sin x}{x}",
    a: 0,
    f: (x) => Math.sin(x) / x,
    L: 1,
    hole: true,
    note: "Undefined at 0, yet the values approach 1. This limit is the reason the derivative of sin x is cos x.",
    view: { x: [-8, 8], y: [-0.5, 1.4] },
    delta: (e) => Math.min(1, Math.sqrt(6 * e)),
  },
  {
    key: "line",
    label: "3x − 1",
    tex: "3x - 1",
    a: 2,
    f: (x) => 3 * x - 1,
    L: 5,
    note: "A polynomial: the limit is just f(2) = 5. For ε-δ, δ = ε/3 always works because the slope is 3.",
    view: { x: [0, 4], y: [-1, 10] },
    delta: (e) => e / 3,
  },
  {
    key: "jump",
    label: "|x| / x",
    tex: "\\dfrac{\\lvert x\\rvert}{x}",
    a: 0,
    f: (x) => (x > 0 ? 1 : -1),
    L: null,
    hole: true,
    note: "From the right the values are 1; from the left they are −1. The one-sided limits disagree, so the limit does not exist.",
    view: { x: [-3, 3], y: [-2, 2] },
  },
  {
    key: "wild",
    label: "sin(1/x)",
    tex: "\\sin\\frac1x",
    a: 0,
    f: (x) => Math.sin(1 / x),
    L: null,
    hole: true,
    note: "The graph oscillates between −1 and 1 infinitely often near 0. No single value is approached: the limit does not exist.",
    view: { x: [-0.6, 0.6], y: [-1.5, 1.5] },
  },
  {
    key: "squeeze",
    label: "x sin(1/x)",
    tex: "x\\sin\\frac1x",
    a: 0,
    f: (x) => x * Math.sin(1 / x),
    L: 0,
    hole: true,
    note: "Still oscillates, but trapped between −|x| and |x|, which both go to 0. Squeeze theorem: the limit is 0.",
    view: { x: [-0.6, 0.6], y: [-0.6, 0.6] },
    delta: (e) => e,
  },
];

const fmt = (v: number) =>
  Number.isFinite(v) ? (Math.abs(v) < 1e-12 ? "0" : v.toFixed(6)) : "undef";

export default function LimitExplorer({
  preset: preset0 = "hole",
  mode: mode0 = "approach",
}: {
  preset?: string;
  mode?: "approach" | "epsilon-delta";
}) {
  const [key, setKey] = useState(
    PRESETS.some((p) => p.key === preset0) ? preset0 : "hole",
  );
  const [mode, setMode] = useState<"approach" | "epsilon-delta">(mode0);
  const P = PRESETS.find((p) => p.key === key)!;
  const span = P.view.x[1] - P.view.x[0];
  const [logH, setLogH] = useState(-0.5); // h = 10^logH * span/4
  const [logEps, setLogEps] = useState(-0.7);
  const [deltaFrac, setDeltaFrac] = useState(0.5);
  const h = Math.pow(10, logH) * (span / 4);
  const eps = Math.pow(10, logEps) * ((P.view.y[1] - P.view.y[0]) / 4);
  const deltaMax = span / 4;
  const delta = deltaFrac * deltaMax;

  // Does the δ-interval stay inside the ε-band? Sample densely.
  const inside = useMemo(() => {
    if (P.L === null) return false;
    for (let i = 1; i <= 400; i++) {
      const t = (delta * i) / 400;
      for (const x of [P.a - t, P.a + t]) {
        const y = P.f(x);
        if (!(Math.abs(y - P.L) < eps)) return false;
      }
    }
    return true;
  }, [P, delta, eps]);

  const rows = [1, 0.1, 0.01, 0.001].map((k) => k * Math.max(h, 1e-9));
  const canEps = P.L !== null;
  const effMode = canEps ? mode : "approach";

  return (
    <WidgetFrame
      title="Limit explorer"
      controls={
        <>
          <Segmented
            label="Function"
            value={key}
            onChange={(k) => setKey(k)}
            options={PRESETS.map((p) => ({ value: p.key, label: p.label }))}
          />
          <Segmented<"approach" | "epsilon-delta">
            label="View"
            value={effMode}
            onChange={setMode}
            options={
              canEps
                ? [
                    { value: "approach", label: "Approach a" },
                    { value: "epsilon-delta", label: "ε–δ game" },
                  ]
                : [{ value: "approach", label: "Approach a" }]
            }
          />
          {effMode === "approach" ? (
            <Slider
              label="Distance h from a"
              value={logH}
              min={-3}
              max={0}
              step={0.01}
              onChange={setLogH}
              format={() => h.toExponential(1)}
            />
          ) : (
            <>
              <Slider
                label="ε (challenge)"
                value={logEps}
                min={-2}
                max={0}
                step={0.01}
                onChange={setLogEps}
                format={() => eps.toFixed(3)}
              />
              <Slider
                label="δ (your answer)"
                value={deltaFrac}
                min={0.001}
                max={1}
                step={0.001}
                onChange={setDeltaFrac}
                format={() => delta.toFixed(4)}
              />
            </>
          )}
        </>
      }
      caption={
        <div className="space-y-2 text-sm">
          <p>
            <Tex
              tex={`\\lim_{x\\to ${P.a}} ${P.tex} ${P.L === null ? "\\ \\text{does not exist}" : `= ${P.L}`}`}
            />
            . {P.note}
          </p>
          {effMode === "approach" ? (
            <table className="w-full font-mono text-xs">
              <thead>
                <tr className="text-muted">
                  <th className="text-left font-normal">x = a − h</th>
                  <th className="text-left font-normal">f(x)</th>
                  <th className="text-left font-normal">x = a + h</th>
                  <th className="text-left font-normal">f(x)</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r}>
                    <td>{(P.a - r).toPrecision(6)}</td>
                    <td>{fmt(P.f(P.a - r))}</td>
                    <td>{(P.a + r).toPrecision(6)}</td>
                    <td>{fmt(P.f(P.a + r))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p
              className={inside ? "text-mint" : "text-pink"}
              data-testid="eps-delta-status"
            >
              {inside
                ? "You win: every x within δ of a (except a itself) lands inside the ε-band."
                : "Not yet: some x within δ of a escapes the ε-band. Shrink δ."}
              {P.delta && (
                <span className="text-muted">
                  {" "}
                  One δ that always works here:{" "}
                  {Math.min(P.delta(eps), deltaMax).toFixed(4)}.
                </span>
              )}
            </p>
          )}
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
        {effMode === "epsilon-delta" && P.L !== null && (
          <>
            <Polygon
              points={[
                [P.view.x[0], P.L - eps],
                [P.view.x[1], P.L - eps],
                [P.view.x[1], P.L + eps],
                [P.view.x[0], P.L + eps],
              ]}
              color="#FFD38C"
              fillOpacity={0.12}
              strokeOpacity={0.5}
            />
            <Polygon
              points={[
                [P.a - delta, P.view.y[0]],
                [P.a + delta, P.view.y[0]],
                [P.a + delta, P.view.y[1]],
                [P.a - delta, P.view.y[1]],
              ]}
              color={inside ? "#5FF4D0" : "#FF8CC6"}
              fillOpacity={0.12}
              strokeOpacity={0.5}
            />
          </>
        )}
        <Plot.OfX
          y={(x) => (Math.abs(x - P.a) < 1e-9 ? NaN : P.f(x))}
          color="#F0F0F0"
          weight={2.2}
          minSamplingDepth={10}
          maxSamplingDepth={16}
        />
        {P.L !== null && P.hole && (
          <Point
            x={P.a}
            y={P.L}
            color="#0b0b0d"
            svgCircleProps={{ stroke: "#F0F0F0", strokeWidth: 2 }}
          />
        )}
        {effMode === "approach" && (
          <>
            <Line.Segment
              point1={[P.a - h, 0]}
              point2={[P.a - h, P.f(P.a - h)]}
              color="#7ED6FF"
              opacity={0.6}
            />
            <Line.Segment
              point1={[P.a + h, 0]}
              point2={[P.a + h, P.f(P.a + h)]}
              color="#FFD38C"
              opacity={0.6}
            />
            <Point x={P.a - h} y={P.f(P.a - h)} color="#7ED6FF" />
            <Point x={P.a + h} y={P.f(P.a + h)} color="#FFD38C" />
          </>
        )}
      </Mafs>
    </WidgetFrame>
  );
}
