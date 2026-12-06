import { useMemo, useState } from "react";
import { Coordinates, Mafs, Plot, Polygon, Line } from "mafs";
import { Tex } from "@/components/math/Tex";
import { Segmented, Slider, WidgetFrame } from "./WidgetFrame";
import { betweenArea } from "./numeric";

/**
 * Area between two curves, with a draggable representative strip.
 * dx presets: y = f(x) on top of y = g(x) (they may cross; the widget shades |f − g|).
 * dy presets: x = f(y) to the right of x = g(y), horizontal strips.
 */
type Preset = {
  key: string;
  label: string;
  dir: "dx" | "dy";
  f: (t: number) => number;
  g: (t: number) => number;
  fTex: string;
  gTex: string;
  a: number;
  b: number;
  view: { x: [number, number]; y: [number, number] };
  exact: string;
};

const AREA_PRESETS: Preset[] = [
  {
    key: "parabola",
    label: "x vs x²",
    dir: "dx",
    f: (x) => x,
    g: (x) => x * x,
    fTex: "y = x",
    gTex: "y = x^2",
    a: 0,
    b: 1,
    view: { x: [-0.4, 1.6], y: [-0.3, 1.3] },
    exact: "\\tfrac16",
  },
  {
    key: "trig",
    label: "sin vs cos (crossing)",
    dir: "dx",
    f: (x) => Math.cos(x),
    g: (x) => Math.sin(x),
    fTex: "y = \\cos x",
    gTex: "y = \\sin x",
    a: 0,
    b: Math.PI / 2,
    view: { x: [-0.3, 2], y: [-0.3, 1.3] },
    exact: "2\\sqrt2 - 2",
  },
  {
    key: "cubic",
    label: "x vs x³ (two pieces)",
    dir: "dx",
    f: (x) => x,
    g: (x) => x ** 3,
    fTex: "y = x",
    gTex: "y = x^3",
    a: -1,
    b: 1,
    view: { x: [-1.5, 1.5], y: [-1.3, 1.3] },
    exact: "\\tfrac12",
  },
  {
    key: "sideways",
    label: "x = y² vs x = y + 2 (dy)",
    dir: "dy",
    f: (y) => y + 2,
    g: (y) => y * y,
    fTex: "x = y + 2",
    gTex: "x = y^2",
    a: -1,
    b: 2,
    view: { x: [-0.5, 4.5], y: [-1.6, 2.6] },
    exact: "\\tfrac92",
  },
];

export default function AreaBetweenCurves({
  preset: preset0 = "parabola",
}: {
  preset?: string;
}) {
  const [key, setKey] = useState(
    AREA_PRESETS.some((p) => p.key === preset0) ? preset0 : "parabola",
  );
  const P = AREA_PRESETS.find((p) => p.key === key)!;
  const [s, setS] = useState(0.3);
  const t = P.a + s * (P.b - P.a);
  const area = useMemo(() => betweenArea(P.f, P.g, P.a, P.b), [P]);
  const signed = useMemo(() => betweenArea(P.f, P.g, P.a, P.b, true), [P]);
  const top = Math.max(P.f(t), P.g(t));
  const bot = Math.min(P.f(t), P.g(t));
  const crosses = Math.abs(area - Math.abs(signed)) > 1e-6;

  // Region polygon: follow f from a → b, then g from b → a. When the curves
  // cross, this outline still shades exactly the set between them.
  const region = useMemo(() => {
    const n = 160;
    const pts: [number, number][] = [];
    for (let i = 0; i <= n; i++) {
      const u = P.a + ((P.b - P.a) * i) / n;
      pts.push(P.dir === "dx" ? [u, P.f(u)] : [P.f(u), u]);
    }
    for (let i = n; i >= 0; i--) {
      const u = P.a + ((P.b - P.a) * i) / n;
      pts.push(P.dir === "dx" ? [u, P.g(u)] : [P.g(u), u]);
    }
    return pts;
  }, [P]);

  const w = (P.b - P.a) / 40;
  const strip: [number, number][] =
    P.dir === "dx"
      ? [
          [t - w / 2, bot],
          [t + w / 2, bot],
          [t + w / 2, top],
          [t - w / 2, top],
        ]
      : [
          [bot, t - w / 2],
          [bot, t + w / 2],
          [top, t + w / 2],
          [top, t - w / 2],
        ];

  const d = P.dir === "dx" ? "x" : "y";
  const lo = P.a.toFixed(2).replace(/\.00$/, "");
  const hi =
    Math.abs(P.b - Math.PI / 2) < 1e-9
      ? "\\pi/2"
      : P.b.toFixed(2).replace(/\.00$/, "");

  return (
    <WidgetFrame
      title="Area between curves"
      controls={
        <>
          <Segmented
            label="Region"
            value={key}
            onChange={(k) => {
              setKey(k);
              setS(0.3);
            }}
            options={AREA_PRESETS.map((p) => ({
              value: p.key,
              label: p.label,
            }))}
          />
          <Slider
            label={`Strip at ${d}`}
            value={s}
            min={0}
            max={1}
            step={0.005}
            onChange={setS}
            format={() => t.toFixed(2)}
          />
        </>
      }
      caption={
        <div className="space-y-1 text-sm">
          <p>
            Strip {P.dir === "dx" ? "height" : "width"} at{" "}
            <Tex tex={`${d} = ${t.toFixed(2)}`} />:{" "}
            <Tex
              tex={`${P.dir === "dx" ? "y_{\\text{top}} - y_{\\text{bottom}}" : "x_{\\text{right}} - x_{\\text{left}}"} = ${(top - bot).toFixed(3)}`}
            />{" "}
            (currently <Tex tex={P.f(t) >= P.g(t) ? P.fTex : P.gTex} /> is{" "}
            {P.dir === "dx" ? "on top" : "on the right"}).
          </p>
          <p>
            <Tex
              tex={`A = \\int_{${lo}}^{${hi}} \\lvert f(${d}) - g(${d})\\rvert\\,d${d} = ${area.toFixed(4)}`}
            />{" "}
            <span className="text-muted">
              (exact: <Tex tex={P.exact} />)
            </span>
          </p>
          {crosses && (
            <p className="text-pink">
              The curves cross, so{" "}
              <Tex
                tex={`\\int (f - g)\\,d${d} = ${(Math.abs(signed) < 5e-5 ? 0 : signed).toFixed(4)}`}
              />{" "}
              is <em>not</em> the area: the pieces where the order flips
              subtract. Split at the crossing.
            </p>
          )}
        </div>
      }
    >
      <Mafs
        height={300}
        viewBox={P.view}
        preserveAspectRatio={false}
        pan={false}
      >
        <Coordinates.Cartesian subdivisions={false} />
        <Polygon
          points={region}
          color="var(--accent)"
          fillOpacity={0.2}
          strokeOpacity={0}
        />
        {P.dir === "dx" ? (
          <>
            <Plot.OfX y={P.f} color="#7ED6FF" weight={2.5} />
            <Plot.OfX y={P.g} color="#FFD38C" weight={2.5} />
          </>
        ) : (
          <>
            <Plot.OfY x={P.f} color="#7ED6FF" weight={2.5} />
            <Plot.OfY x={P.g} color="#FFD38C" weight={2.5} />
          </>
        )}
        <Polygon points={strip} color="#5FF4D0" fillOpacity={0.55} weight={1} />
        {P.dir === "dx" ? (
          <Line.Segment point1={[t, bot]} point2={[t, top]} color="#5FF4D0" />
        ) : (
          <Line.Segment point1={[bot, t]} point2={[top, t]} color="#5FF4D0" />
        )}
      </Mafs>
    </WidgetFrame>
  );
}
