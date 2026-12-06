import { useMemo, useState } from "react";
import { Coordinates, Mafs, Plot, Polygon } from "mafs";
import { Tex } from "@/components/math/Tex";
import { Segmented, Slider, WidgetFrame } from "./WidgetFrame";
import { approximate } from "./numeric";

/**
 * Work as the area under a force-displacement curve. Spring (Hooke's law),
 * Coulomb repulsion (inverse square) and a hanging cable / leaky bucket.
 */
type Mode = "spring" | "coulomb" | "bucket";

const MODES: Record<
  Mode,
  {
    label: string;
    xLabel: string;
    range: [number, number];
    view: { x: [number, number]; y: [number, number] };
  }
> = {
  spring: {
    label: "Spring F = kx",
    xLabel: "stretch x (m)",
    range: [0, 0.5],
    view: { x: [-0.05, 0.55], y: [-3, 32] },
  },
  coulomb: {
    label: "Charges F = kqQ/r²",
    xLabel: "separation r (m)",
    range: [0.05, 0.3],
    view: { x: [0, 0.32], y: [-4, 40] },
  },
  bucket: {
    label: "Leaky bucket",
    xLabel: "height y (m)",
    range: [0, 10],
    view: { x: [-0.5, 10.5], y: [-5, 48] },
  },
};

export default function WorkAsArea({
  mode: mode0 = "spring" as Mode,
}: {
  mode?: Mode;
}) {
  const [mode, setMode] = useState<Mode>(mode0);
  const [k, setK] = useState(50);
  const [a, setA] = useState(
    mode0 === "bucket" ? 0 : mode0 === "coulomb" ? 0.05 : 0.1,
  );
  const [b, setB] = useState(
    mode0 === "bucket" ? 10 : mode0 === "coulomb" ? 0.1 : 0.3,
  );
  const M = MODES[mode];

  const f = useMemo(() => {
    if (mode === "spring") return (x: number) => k * x;
    if (mode === "coulomb") return (r: number) => (8.99e-8 / (r * r)) * 1e6; // µN
    return (y: number) => 40 - 2 * y; // N
  }, [mode, k]);
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  const W = approximate(f, lo, hi, 400, "simpson");
  const unit = mode === "coulomb" ? "\\mu\\text{J}" : "\\text{J}";
  const fTex =
    mode === "spring"
      ? `${k}x`
      : mode === "coulomb"
        ? "\\frac{kqQ}{r^2}"
        : "40 - 2y";
  const v = mode === "spring" ? "x" : mode === "coulomb" ? "r" : "y";

  const poly = useMemo(() => {
    const pts: [number, number][] = [[lo, 0]];
    for (let i = 0; i <= 120; i++) {
      const x = lo + ((hi - lo) * i) / 120;
      pts.push([x, Math.min(f(x), M.view.y[1])]);
    }
    pts.push([hi, 0]);
    return pts;
  }, [f, lo, hi, M]);

  const setRange = (m: Mode) => {
    setMode(m);
    const r = MODES[m].range;
    if (m === "spring") {
      setA(0.1);
      setB(0.3);
    } else if (m === "coulomb") {
      setA(0.05);
      setB(0.1);
    } else {
      setA(r[0]);
      setB(r[1]);
    }
  };
  const [r0, r1] = M.range;
  const step = (r1 - r0) / 200;

  return (
    <WidgetFrame
      title="Work is area under force"
      controls={
        <>
          <Segmented
            label="Situation"
            value={mode}
            onChange={setRange}
            options={(Object.keys(MODES) as Mode[]).map((m) => ({
              value: m,
              label: MODES[m].label,
            }))}
          />
          {mode === "spring" && (
            <Slider
              label="Spring k (N/m)"
              value={k}
              min={10}
              max={60}
              step={1}
              onChange={setK}
            />
          )}
          <Slider
            label={`Start ${v}`}
            value={a}
            min={r0}
            max={r1}
            step={step}
            onChange={setA}
            format={(x) => x.toFixed(2)}
          />
          <Slider
            label={`End ${v}`}
            value={b}
            min={r0}
            max={r1}
            step={step}
            onChange={setB}
            format={(x) => x.toFixed(2)}
          />
        </>
      }
      caption={
        <div className="space-y-1 text-sm">
          <p>
            <Tex
              tex={`W = \\int_{${lo.toFixed(2)}}^{${hi.toFixed(2)}} ${fTex}\\,d${v} = ${W.toFixed(mode === "coulomb" ? 3 : 3)}\\ ${unit}`}
            />
          </p>
          <p className="text-muted">
            Horizontal axis: {M.xLabel}. Vertical axis: force (
            {mode === "coulomb" ? "µN" : "N"}). Each thin strip is force ×
            distance for one small step; the shaded area adds them up.
            {mode === "bucket" &&
              " The bucket gets lighter as it rises, so the force line slopes down."}
            {mode === "coulomb" &&
              " Pushing like charges together gets much harder as they get close: the curve shoots up."}
          </p>
        </div>
      }
    >
      <Mafs
        height={280}
        viewBox={{ ...M.view, padding: 0 }}
        preserveAspectRatio={false}
        pan={false}
      >
        <Coordinates.Cartesian
          subdivisions={false}
          xAxis={{
            lines: mode === "bucket" ? 1 : 0.05,
            labels: (x) => (mode === "bucket" ? String(x) : x.toFixed(2)),
          }}
          yAxis={{
            lines: mode === "coulomb" ? 10 : mode === "bucket" ? 10 : 5,
          }}
        />
        <Polygon
          points={poly}
          color="var(--accent)"
          fillOpacity={0.25}
          strokeOpacity={0}
        />
        <Plot.OfX
          y={(x) => (x >= r0 && x <= r1 ? f(x) : NaN)}
          color="#F0F0F0"
          weight={2.5}
        />
      </Mafs>
    </WidgetFrame>
  );
}
