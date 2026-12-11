import { useState } from "react";
import { Coordinates, Line, Mafs, MovablePoint, Plot } from "mafs";
import { Tex } from "@/components/math/Tex";
import { Segmented, Slider, WidgetFrame } from "./WidgetFrame";
import { evalPoly, polyFit, sse, type Vec2 } from "./linalg";

const PRESETS: Record<string, { label: string; pts: Vec2[]; xl: string; yl: string; note: string }> = {
  sensor: {
    label: "Sensor calibration",
    pts: [[0, 0.6], [1, 1.3], [2, 2.4], [3, 2.9], [4, 4.2], [5, 4.8]],
    xl: "temperature (×10 °C)",
    yl: "output (V)",
    note: "A temperature sensor's output voltage at six reference temperatures. The fitted slope is the sensitivity and the intercept is the offset.",
  },
  resistor: {
    label: "Ohm's law",
    pts: [[0.5, 1.2], [1, 2.1], [1.5, 2.8], [2, 4.3], [2.5, 4.9], [3, 6.2]],
    xl: "current (A)",
    yl: "voltage (V)",
    note: "Noisy voltage readings against current. The best-fit slope estimates the resistance in ohms.",
  },
  curve: {
    label: "Curved data",
    pts: [[-2, 4.2], [-1, 1.4], [0, 0.3], [1, 0.8], [2, 3.6], [3, 8.9]],
    xl: "x",
    yl: "y",
    note: "A straight line fits this badly. Switch the model to a parabola: the columns of A become 1, x and x², and the same normal equations apply.",
  },
};

const f2 = (v: number) => (Math.abs(v) < 5e-3 ? "0" : v.toFixed(2));

/** Least squares by the normal equations: drag the data points, compare your own line with the best fit, and see the residuals it minimizes. */
export default function LeastSquaresFit({ preset = "sensor" }: { preset?: string }) {
  const [key, setKey] = useState(PRESETS[preset] ? preset : "sensor");
  const P = PRESETS[key]!;
  const [pts, setPts] = useState<Vec2[]>(P.pts);
  const [deg, setDeg] = useState<"1" | "2">(key === "curve" ? "2" : "1");
  const [m, setM] = useState(1);
  const [b0, setB0] = useState(0);
  let fit: { coef: number[]; sse: number } | null = null;
  try {
    fit = polyFit(pts, deg === "2" ? 2 : 1);
  } catch {
    fit = null;
  }
  const mine = sse(pts, [b0, m]);
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const xr: [number, number] = [Math.min(...xs) - 1, Math.max(...xs) + 1];
  const yr: [number, number] = [Math.min(0, ...ys) - 1, Math.max(...ys) + 1.5];
  const model = deg === "2" ? "c_0 + c_1 x + c_2 x^2" : "c_0 + c_1 x";
  const coefTex = fit ? fit.coef.map((c, k) => `c_${k} = ${f2(c)}`).join(",\\ ") : "";

  return (
    <WidgetFrame
      title="Least-squares fit"
      controls={
        <>
          <Segmented
            label="Data"
            value={key}
            onChange={(k) => {
              setKey(k);
              setPts(PRESETS[k]!.pts);
              setDeg(k === "curve" ? "2" : "1");
            }}
            options={Object.entries(PRESETS).map(([v, p]) => ({ value: v, label: p.label }))}
          />
          <Segmented label="Model" value={deg} onChange={setDeg} options={[{ value: "1", label: "Line" }, { value: "2", label: "Parabola" }]} />
          <Slider label="your slope" value={m} min={-3} max={4} step={0.05} onChange={setM} format={f2} />
          <Slider label="your intercept" value={b0} min={-3} max={3} step={0.05} onChange={setB0} format={f2} />
        </>
      }
      caption={
        <div className="space-y-1 text-sm">
          <p>
            <Tex tex={`y \\approx ${model}:\\quad A^{\\mathsf T}A\\,\\mathbf c = A^{\\mathsf T}\\mathbf y \\;\\Rightarrow\\; ${coefTex}`} />
          </p>
          <p>
            Sum of squared residuals: best fit {fit ? f2(fit.sse) : "n/a"}, your line {f2(mine)}.{" "}
            {fit && deg === "1" && mine - fit.sse < 0.02 ? "You found it." : "No line can beat the best fit."}
          </p>
          <p className="text-muted">
            {P.note} Axes: {P.xl} across, {P.yl} up. Drag any data point.
          </p>
        </div>
      }
    >
      <Mafs height={320} viewBox={{ x: xr, y: yr }} preserveAspectRatio={false} pan={false}>
        <Coordinates.Cartesian subdivisions={false} />
        {fit &&
          pts.map(([x, y], k) => (
            <Line.Segment key={k} point1={[x, y]} point2={[x, evalPoly(fit!.coef, x)]} color="#FF7A90" opacity={0.8} />
          ))}
        {fit && <Plot.OfX y={(x) => evalPoly(fit!.coef, x)} color="var(--accent)" weight={3} />}
        <Plot.OfX y={(x) => b0 + m * x} color="#9ca3af" style="dashed" />
        {pts.map((p, k) => (
          <MovablePoint
            key={k}
            point={p}
            color="#FFB36B"
            onMove={(q) => setPts(pts.map((r, j) => (j === k ? ([Math.round(q[0] * 10) / 10, Math.round(q[1] * 10) / 10] as Vec2) : r)))}
          />
        ))}
      </Mafs>
    </WidgetFrame>
  );
}
