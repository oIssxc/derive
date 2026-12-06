import { useMemo, useState } from "react";
import { Coordinates, Line, Mafs, Plot, Polygon } from "mafs";
import { Tex } from "@/components/math/Tex";
import { Segmented, Slider, WidgetFrame } from "./WidgetFrame";
import { polarArcLength, polarArea, type PolarFn } from "./curves";

type Kind = "cardioid" | "rose" | "limacon" | "spiral" | "dipole";
const CURVES: Record<Kind, { label: string; r: (k: number) => PolarFn; tex: (k: number) => string; max: number; note: string }> = {
  cardioid: { label: "Cardioid", r: () => (t) => 1 + Math.cos(t), tex: () => "r = 1 + \\cos\\theta", max: 2.3, note: "A cardioid microphone pattern: full sensitivity in front, none from directly behind." },
  rose: { label: "Rose", r: (k) => (t) => Math.cos(k * t), tex: (k) => `r = \\cos(${k}\\theta)`, max: 1.2, note: "Odd k gives k petals; even k gives 2k petals. Negative r plots on the opposite side." },
  limacon: { label: "Limaçon", r: () => (t) => 1 + 2 * Math.cos(t), tex: () => "r = 1 + 2\\cos\\theta", max: 3.3, note: "When r goes negative the curve makes an inner loop." },
  spiral: { label: "Spiral", r: () => (t) => 0.12 * t, tex: () => "r = 0.12\\,\\theta", max: 1.6, note: "An Archimedean spiral: each turn adds the same spacing, like a groove on a record or a spiral inductor on a chip." },
  dipole: {
    label: "Dipole antenna",
    r: () => (t) => Math.sin(t) ** 2,
    tex: () => "r = \\sin^2\\theta",
    max: 1.2,
    note: "The radiated power of a short dipole antenna lying along the horizontal axis: nothing off the ends, maximum broadside.",
  },
};

/** A polar curve traced as θ increases, with the area swept between two angles. */
export default function PolarGrapher({ curve: c0 = "cardioid" as Kind }: { curve?: Kind }) {
  const [kind, setKind] = useState<Kind>(c0);
  const [k, setK] = useState(3);
  const [a, setA] = useState(0);
  const [b, setB] = useState(Math.PI / 2);
  const C = CURVES[kind];
  const r = useMemo(() => C.r(k), [C, k]);
  const tMax = kind === "spiral" ? 4 * Math.PI : 2 * Math.PI;
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  const A = polarArea(r, lo, hi);
  const L = polarArcLength(r, lo, hi, 2000);

  const wedge = useMemo(() => {
    const pts: [number, number][] = [[0, 0]];
    for (let i = 0; i <= 160; i++) {
      const th = lo + ((hi - lo) * i) / 160;
      pts.push([r(th) * Math.cos(th), r(th) * Math.sin(th)]);
    }
    return pts;
  }, [r, lo, hi]);

  const M = C.max;
  const deg = (x: number) => `${Math.round((x * 180) / Math.PI)}°`;

  return (
    <WidgetFrame
      title="Polar graphs and swept area"
      controls={
        <>
          <Segmented label="Curve" value={kind} onChange={setKind} options={(Object.keys(CURVES) as Kind[]).map((v) => ({ value: v, label: CURVES[v].label }))} />
          {kind === "rose" && <Slider label="Petal number k" value={k} min={2} max={6} step={1} onChange={setK} />}
          <Slider label="From α" value={a} min={0} max={tMax} step={Math.PI / 36} onChange={setA} format={deg} />
          <Slider label="To β" value={b} min={0} max={tMax} step={Math.PI / 36} onChange={setB} format={deg} />
        </>
      }
      caption={
        <div className="space-y-1 text-sm">
          <p>
            <Tex tex={`${C.tex(k)}:\\quad A = \\tfrac12\\int_{${lo.toFixed(2)}}^{${hi.toFixed(2)}} r^2\\,d\\theta \\approx ${A.toFixed(4)},\\qquad L = \\int \\sqrt{r^2 + (r^{\\prime})^2}\\,d\\theta \\approx ${L.toFixed(4)}`} />
          </p>
          <p className="text-muted">
            The shaded wedge is the area swept by the radius from α to β: thin pie slices of area <Tex tex="\tfrac12 r^2\,d\theta" />, not rectangles.
            The dashed lines mark the two angles. {C.note}
          </p>
        </div>
      }
    >
      <Mafs height={320} viewBox={{ x: [-M, M], y: [-M, M] }} pan={false}>
        <Coordinates.Polar subdivisions={2} lines={0.5} />
        <Polygon points={wedge} color="var(--accent)" fillOpacity={0.3} strokeOpacity={0} />
        <Plot.Parametric xy={(t) => [r(t) * Math.cos(t), r(t) * Math.sin(t)]} domain={[0, tMax]} color="#F0F0F0" weight={2.5} />
        <Line.Segment point1={[0, 0]} point2={[M * Math.cos(lo), M * Math.sin(lo)]} color="#888" style="dashed" />
        <Line.Segment point1={[0, 0]} point2={[M * Math.cos(hi), M * Math.sin(hi)]} color="#888" style="dashed" />
      </Mafs>
    </WidgetFrame>
  );
}
