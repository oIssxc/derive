import { useMemo, useState } from "react";
import { Coordinates, Line, Mafs, Plot, Polygon } from "mafs";
import { Tex } from "@/components/math/Tex";
import { Segmented, Slider, WidgetFrame } from "./WidgetFrame";
import { density, prob, type Dist } from "./pdf";

const PARAM: Record<Dist, { label: string; min: number; max: number; step: number; init: number }> = {
  uniform: { label: "Width", min: 1, max: 10, step: 0.5, init: 6 },
  exponential: { label: "Mean 1/λ", min: 0.5, max: 5, step: 0.1, init: 2 },
  normal: { label: "σ", min: 0.4, max: 3, step: 0.1, init: 1.5 },
  triangular: { label: "Peak position", min: 0.1, max: 0.9, step: 0.05, init: 0.3 },
};

/** A density with a shaded probability P(a ≤ X ≤ b), and mean and median marked. */
export default function PdfExplorer({ dist: d0 = "exponential" as Dist }: { dist?: Dist }) {
  const [d, setD] = useState<Dist>(d0);
  const [p, setP] = useState(PARAM[d0].init);
  const [a, setA] = useState(1);
  const [b, setB] = useState(3);
  const D = useMemo(() => density(d, p), [d, p]);
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  const P = prob(D, lo, hi);
  const ymax = Math.max(...Array.from({ length: 200 }, (_, i) => D.f(D.lo + ((D.hi - D.lo) * i) / 199)), 0.1) * 1.2;

  const shade = useMemo(() => {
    const pts: [number, number][] = [[lo, 0]];
    for (let i = 0; i <= 160; i++) {
      const x = lo + ((hi - lo) * i) / 160;
      pts.push([x, D.f(x)]);
    }
    pts.push([hi, 0]);
    return pts;
  }, [D, lo, hi]);

  const choose = (v: Dist) => {
    setD(v);
    setP(PARAM[v].init);
  };

  return (
    <WidgetFrame
      title="Probability is area under a density"
      controls={
        <>
          <Segmented label="Distribution" value={d} onChange={choose} options={(Object.keys(PARAM) as Dist[]).map((v) => ({ value: v, label: density(v, PARAM[v].init).label }))} />
          <Slider label={PARAM[d].label} value={p} min={PARAM[d].min} max={PARAM[d].max} step={PARAM[d].step} onChange={setP} format={(x) => x.toFixed(2)} />
          <Slider label="From a" value={a} min={0} max={10} step={0.1} onChange={setA} format={(x) => x.toFixed(1)} />
          <Slider label="To b" value={b} min={0} max={10} step={0.1} onChange={setB} format={(x) => x.toFixed(1)} />
        </>
      }
      caption={
        <div className="space-y-1 text-sm">
          <p>
            <Tex tex={`f(x) = ${D.tex}:\\quad P(${lo.toFixed(1)} \\le X \\le ${hi.toFixed(1)}) = \\int_{${lo.toFixed(1)}}^{${hi.toFixed(1)}} f(x)\\,dx \\approx ${P.toFixed(4)}`} />
          </p>
          <p>
            <Tex tex={`\\mu = \\int x f(x)\\,dx = ${D.mean.toFixed(3)},\\qquad \\text{median } m = ${D.median.toFixed(3)}`} />
          </p>
          <p className="text-muted">
            The total area under any density is 1. The orange line is the mean (the balance point of the shaded shape, as in the
            center-of-mass lesson); the dashed line is the median, which splits the area in half. A long right tail pulls the mean
            to the right of the median.
          </p>
        </div>
      }
    >
      <Mafs height={260} viewBox={{ x: [D.lo, D.hi], y: [-ymax * 0.08, ymax], padding: 0 }} preserveAspectRatio={false} pan={false}>
        <Coordinates.Cartesian subdivisions={false} xAxis={{ lines: 1 }} yAxis={{ lines: ymax > 0.6 ? 0.2 : 0.1, labels: (y) => (y > 0 ? y.toFixed(1) : "") }} />
        <Polygon points={shade} color="var(--accent)" fillOpacity={0.3} strokeOpacity={0} />
        <Plot.OfX y={D.f} color="#F0F0F0" weight={2} minSamplingDepth={10} />
        <Line.Segment point1={[D.mean, 0]} point2={[D.mean, ymax]} color="#FFB36B" weight={2} />
        <Line.Segment point1={[D.median, 0]} point2={[D.median, ymax]} color="#AAAAAA" style="dashed" />
      </Mafs>
    </WidgetFrame>
  );
}
