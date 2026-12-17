import { useMemo, useState } from "react";
import { Coordinates, Line, Mafs, Plot, Point, Polygon, Polyline } from "mafs";
import { Tex } from "@/components/math/Tex";
import { Segmented, Slider, WidgetFrame } from "./WidgetFrame";
import { convolveAt, convolveCurve, shape, type ConvShape } from "./convslider";

const TEX: Record<ConvShape, string> = {
  rect: "u(t) - u(t - 1)",
  tri: "\\Lambda(t - 1)",
  exp: "e^{-at}u(t)",
};

const OPTIONS: { value: ConvShape; label: string }[] = [
  { value: "rect", label: "Rect" },
  { value: "tri", label: "Triangle" },
  { value: "exp", label: "Exponential" },
];

const T0 = -3;
const T1 = 6;

/**
 * Flip-and-slide continuous convolution. Top: x(τ) and the flipped, shifted h(t − τ), with their product shaded.
 * Bottom: the running output y(t) = ∫ x(τ) h(t − τ) dτ; the shaded area on top is the height of the dot below.
 */
export default function ConvolutionSlider({
  x: x0 = "rect",
  h: h0 = "exp",
  a: a0 = 1,
  t: tStart = 1.5,
}: {
  x?: ConvShape;
  h?: ConvShape;
  a?: number;
  t?: number;
}) {
  const [xs, setXs] = useState<ConvShape>(x0);
  const [hs, setHs] = useState<ConvShape>(h0);
  const [a, setA] = useState(a0);
  const [t, setT] = useState(tStart);

  const curve = useMemo(() => convolveCurve(xs, hs, T0, T1, 160, a), [xs, hs, a]);
  const yMax = Math.max(0.5, ...curve.map((p) => p[1])) * 1.2;
  const yt = convolveAt(xs, hs, t, a);

  const product = useMemo(() => {
    const pts: [number, number][] = [];
    if (t <= 0) return pts;
    const n = 160;
    pts.push([0, 0]);
    for (let k = 0; k <= n; k++) {
      const tau = (t * k) / n;
      pts.push([tau, shape(xs, tau, a) * shape(hs, t - tau, a)]);
    }
    pts.push([t, 0]);
    return pts;
  }, [xs, hs, a, t]);

  const usesExp = xs === "exp" || hs === "exp";
  const past = curve.filter((p) => p[0] <= t);

  return (
    <WidgetFrame
      title="Flip and slide"
      controls={
        <>
          <Segmented label="Input x(t)" value={xs} onChange={setXs} options={OPTIONS} />
          <Segmented label="Impulse resp. h(t)" value={hs} onChange={setHs} options={OPTIONS} />
          <Slider label={<Tex tex="t" />} value={t} min={-1} max={T1} step={0.02} onChange={setT} format={(v) => v.toFixed(2)} />
          {usesExp && <Slider label={<Tex tex="a" />} value={a} min={0.5} max={3} step={0.1} onChange={setA} format={(v) => v.toFixed(1)} />}
        </>
      }
      caption={
        <div className="space-y-1 text-sm">
          <p>
            <Tex tex={`x(t) = ${TEX[xs]},\\quad h(t) = ${TEX[hs]},\\quad y(${t.toFixed(2)}) = \\int x(\\tau)\\,h(${t.toFixed(2)} - \\tau)\\,d\\tau \\approx ${yt.toFixed(3)}`} />
          </p>
          <p className="text-muted">
            Top: <span className="text-[var(--accent)]">x(τ)</span> stays put while{" "}
            <span className="text-[#FFB86B]">h(t − τ)</span>, the impulse response flipped and slid right by t, moves across it.
            The shaded region is their product; its area is the output at this one instant. Bottom: that area traced out as t
            moves, so the dot always sits at the shaded area above. Note where the overlap begins and ends: those values of t are
            where the formula for y(t) changes.
          </p>
        </div>
      }
    >
      <div className="grid gap-3">
        <Mafs height={200} viewBox={{ x: [-3, T1], y: [-0.2, 1.3], padding: 0 }} preserveAspectRatio={false} pan={false}>
          <Coordinates.Cartesian subdivisions={false} xAxis={{ lines: 1 }} yAxis={{ lines: 0.5 }} />
          {product.length > 2 && <Polygon points={product} color="#5FF4D0" fillOpacity={0.35} strokeOpacity={0} />}
          <Plot.OfX y={(tau) => shape(xs, tau, a)} domain={[-3, T1]} color="var(--accent)" weight={2.5} minSamplingDepth={10} />
          <Plot.OfX y={(tau) => shape(hs, t - tau, a)} domain={[-3, T1]} color="#FFB86B" weight={2.5} minSamplingDepth={10} />
          <Line.Segment point1={[t, -0.2]} point2={[t, 1.3]} color="#FFB86B" opacity={0.4} style="dashed" />
        </Mafs>
        <Mafs height={170} viewBox={{ x: [-3, T1], y: [-0.1 * yMax, yMax], padding: 0 }} preserveAspectRatio={false} pan={false}>
          <Coordinates.Cartesian subdivisions={false} xAxis={{ lines: 1 }} yAxis={{ lines: yMax > 1.5 ? 1 : 0.5 }} />
          <Polyline points={curve} color="#9A9A9A" strokeOpacity={0.4} />
          {past.length > 1 && <Polyline points={past} color="#5FF4D0" weight={2.5} />}
          <Point x={t} y={yt} color="#5FF4D0" />
        </Mafs>
      </div>
    </WidgetFrame>
  );
}
