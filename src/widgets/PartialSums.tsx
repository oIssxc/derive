import { useMemo, useState } from "react";
import { Coordinates, Line, Mafs, Point } from "mafs";
import { Tex } from "@/components/math/Tex";
import { Segmented, Slider, WidgetFrame } from "./WidgetFrame";
import { SERIES, partialSums, type SeriesKind } from "./series";

const META: Record<SeriesKind, { label: string; tex: (p: number) => string; note: string; param?: { label: string; min: number; max: number; step: number; def: number } }> = {
  geometric: {
    label: "Geometric",
    tex: (r) => `\\sum_{n=0}^{\\infty} (${r.toFixed(2)})^n`,
    note: "Converges to 1/(1 − r) exactly when |r| < 1. Try r = −0.9: the partial sums zigzag around the limit.",
    param: { label: "Ratio r", min: -1.1, max: 1.1, step: 0.05, def: 0.5 },
  },
  harmonic: { label: "Harmonic", tex: () => "\\sum_{n=1}^{\\infty} \\frac1n", note: "The terms go to 0, but the partial sums grow like ln n without bound. Terms → 0 is not enough." },
  pseries: {
    label: "p-series",
    tex: (p) => `\\sum_{n=1}^{\\infty} \\frac{1}{n^{${p.toFixed(2)}}}`,
    note: "Converges exactly when p > 1. Near p = 1 the convergence is painfully slow.",
    param: { label: "Power p", min: 0.5, max: 3, step: 0.05, def: 2 },
  },
  altharmonic: { label: "Alt. harmonic", tex: () => "\\sum_{n=1}^{\\infty} \\frac{(-1)^{n+1}}{n}", note: "Converges to ln 2. Each partial sum is within the next term of the limit (the alternating series bound)." },
  telescoping: { label: "Telescoping", tex: () => "\\sum_{n=1}^{\\infty} \\frac{1}{n(n+1)}", note: "Partial fractions make S_N = 1 − 1/(N + 1), so the sum is exactly 1." },
  factorial: { label: "1/n!", tex: () => "\\sum_{n=0}^{\\infty} \\frac{1}{n!}", note: "Factorials grow so fast that a handful of terms pins down e = 2.71828…" },
};

/** Terms a_n (small dots) and partial sums S_N (connected), with the limit when it exists. */
export default function PartialSums({ series: s0 = "geometric" as SeriesKind }: { series?: SeriesKind }) {
  const [kind, setKind] = useState<SeriesKind>(s0);
  const m = META[kind];
  const [param, setParam] = useState(m.param?.def ?? 0);
  const [N, setN] = useState(20);
  const p = m.param ? param : 0;
  const data = useMemo(() => partialSums(kind, N, p), [kind, N, p]);
  const limit = SERIES[kind].sum(p);
  const last = data[data.length - 1]!;
  const ys = data.flatMap((d) => [d.a, d.s]).concat(limit ?? 0, 0);
  const lo = Math.max(-6, Math.min(...ys));
  const hi = Math.min(8, Math.max(...ys));
  const pad = (hi - lo) * 0.1 + 0.1;

  const choose = (k: SeriesKind) => {
    setKind(k);
    if (META[k].param) setParam(META[k].param!.def);
  };

  return (
    <WidgetFrame
      title="Partial sums of a series"
      controls={
        <>
          <Segmented label="Series" value={kind} onChange={choose} options={(Object.keys(META) as SeriesKind[]).map((v) => ({ value: v, label: META[v].label }))} />
          {m.param && <Slider label={m.param.label} value={param} min={m.param.min} max={m.param.max} step={m.param.step} onChange={setParam} format={(x) => x.toFixed(2)} />}
          <Slider label="Terms N" value={N} min={1} max={60} step={1} onChange={setN} />
        </>
      }
      caption={
        <div className="space-y-1 text-sm">
          <p>
            <Tex tex={`${m.tex(p)}:\\quad S_{${N}} \\approx ${last.s.toFixed(6)}`} />
            {limit !== null ? <Tex tex={`,\\quad \\text{sum} = ${limit.toFixed(6)},\\quad \\lvert S_N - S\\rvert \\approx ${Math.abs(last.s - limit).toExponential(2)}`} /> : <span> (diverges)</span>}
          </p>
          <p className="text-muted">Small dots: the terms <Tex tex="a_n" />. Large dots: the partial sums <Tex tex="S_N" />. Dashed: the sum, when it exists. {m.note}</p>
        </div>
      }
    >
      <Mafs height={260} viewBox={{ x: [-1, N + 1], y: [lo - pad, hi + pad], padding: 0 }} preserveAspectRatio={false} pan={false}>
        <Coordinates.Cartesian subdivisions={false} xAxis={{ lines: Math.max(1, Math.round(N / 10)) }} yAxis={{ lines: Math.max(0.25, Math.round((hi - lo) / 4)) || 0.5 }} />
        {limit !== null && <Line.Segment point1={[-1, limit]} point2={[N + 1, limit]} color="#FFB36B" style="dashed" />}
        {data.map((d, i) =>
          i > 0 ? <Line.Segment key={`l${d.n}`} point1={[data[i - 1]!.n, data[i - 1]!.s]} point2={[d.n, d.s]} color="var(--accent)" opacity={0.6} /> : null,
        )}
        {data.map((d) => (
          <Point key={`a${d.n}`} x={d.n} y={Math.max(lo - pad, Math.min(hi + pad, d.a))} color="#888" svgCircleProps={{ r: 2.5 }} />
        ))}
        {data.map((d) => (
          <Point key={`s${d.n}`} x={d.n} y={Math.max(lo - pad, Math.min(hi + pad, d.s))} color="var(--accent)" svgCircleProps={{ r: 4 }} />
        ))}
      </Mafs>
    </WidgetFrame>
  );
}
