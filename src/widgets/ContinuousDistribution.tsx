import { useId, useMemo, useState } from "react";
import { Tex } from "@/components/math/Tex";
import { Segmented, Slider, WidgetFrame } from "./WidgetFrame";
import { continuousDist, continuousRange, type ContinuousFamily, type ContinuousParams } from "./prob";

/**
 * PDF / CDF of the standard continuous families with a shaded P(a < X < b),
 * parameter sliders, mean / SD readouts and z-scores for the normal.
 */
const FAMILIES: { value: ContinuousFamily; label: string }[] = [
  { value: "normal", label: "Normal" },
  { value: "exponential", label: "Exponential" },
  { value: "uniform", label: "Uniform" },
  { value: "gamma", label: "Gamma" },
  { value: "weibull", label: "Weibull" },
];

const DEFAULT: ContinuousParams = { mu: 0, sigma: 1, rate: 0.5, lo: 2, hi: 6, shape: 2, scale: 1.5, wShape: 1.5, wScale: 3 };

/** Units for the readouts, so the numbers read as engineering quantities. */
const UNITS: Record<ContinuousFamily, { x: string; xLabel: string }> = {
  normal: { x: "", xLabel: "x (measurement)" },
  exponential: { x: " h", xLabel: "waiting time x (h)" },
  uniform: { x: " mm", xLabel: "position x (mm)" },
  gamma: { x: " h", xLabel: "time x (h)" },
  weibull: { x: " yr", xLabel: "lifetime x (years)" },
};

const W = 560;
const H = 250;
const PAD_L = 42;
const PAD_R = 12;
const PAD_T = 12;
const PAD_B = 30;
const NPTS = 300;
const ACC = "var(--accent)";
const MARK = "#e8a33d";

function defaultAB(f: ContinuousFamily, prm: ContinuousParams): [number, number] {
  const D = continuousDist(f, prm);
  const lo = Math.max(D.xMin, D.mean - D.sd);
  const hi = Math.min(D.xMax, D.mean + D.sd);
  return [round(lo), round(hi)];
}
function round(x: number) {
  return Math.round(x * 100) / 100;
}
function fmt(x: number, d = 3) {
  return x.toFixed(d);
}

export default function ContinuousDistribution({ family: family0 = "normal" }: { family?: ContinuousFamily }) {
  const [family, setFamily] = useState<ContinuousFamily>(family0);
  const [prm, setPrm] = useState<ContinuousParams>(DEFAULT);
  const [ab, setAB] = useState<[number, number]>(() => defaultAB(family0, DEFAULT));
  const [view, setView] = useState<"pdf" | "cdf">("pdf");
  const hatch = `cd-hatch-${useId().replace(/:/g, "")}`;

  const D = useMemo(() => continuousDist(family, prm), [family, prm]);
  const xMin = D.xMin;
  const xMax = D.xMax;
  const a = Math.min(Math.max(Math.min(ab[0], ab[1]), xMin), xMax);
  const b = Math.min(Math.max(Math.max(ab[0], ab[1]), xMin), xMax);
  const pr = continuousRange(D, a, b);
  const U = UNITS[family];

  const set = (patch: Partial<ContinuousParams>) => setPrm((q) => ({ ...q, ...patch }));
  const chooseFamily = (f: ContinuousFamily) => {
    setFamily(f);
    setAB(defaultAB(f, prm));
  };

  const geom = useMemo(() => {
    const xs: number[] = [];
    for (let i = 0; i <= NPTS; i++) xs.push(xMin + ((xMax - xMin) * i) / NPTS);
    const ys = xs.map((x) => (view === "pdf" ? D.pdf(x) : D.cdf(x)));
    let yMax = 1.05;
    if (view === "pdf") {
      let m = 0;
      for (let i = 1; i < ys.length; i++) {
        const v = ys[i] ?? 0;
        if (Number.isFinite(v) && v > m) m = v;
      }
      yMax = Math.min(m, 3 / D.sd) * 1.12 || 1;
    }
    return { xs, ys, yMax };
  }, [D, view, xMin, xMax]);

  const plotW = W - PAD_L - PAD_R;
  const plotH = H - PAD_T - PAD_B;
  const X = (x: number) => PAD_L + ((x - xMin) / (xMax - xMin)) * plotW;
  const Y = (y: number) => PAD_T + plotH * (1 - Math.min(y, geom.yMax) / geom.yMax);

  const curve = geom.xs.map((x, i) => `${i === 0 ? "M" : "L"}${X(x).toFixed(2)},${Y(geom.ys[i] ?? 0).toFixed(2)}`).join(" ");

  const shade = (() => {
    if (view !== "pdf" || b <= a) return "";
    const n = 120;
    const pts: string[] = [`M${X(a).toFixed(2)},${Y(0).toFixed(2)}`];
    for (let i = 0; i <= n; i++) {
      const x = a + ((b - a) * i) / n;
      pts.push(`L${X(x).toFixed(2)},${Y(D.pdf(x)).toFixed(2)}`);
    }
    pts.push(`L${X(b).toFixed(2)},${Y(0).toFixed(2)} Z`);
    return pts.join(" ");
  })();

  const xTicks = ticks(xMin, xMax, 7);
  const yTicks = view === "cdf" ? [0, 0.25, 0.5, 0.75, 1] : ticks(0, geom.yMax, 4).filter((t) => t >= 0);
  const step = Math.max((xMax - xMin) / 400, 0.01);
  const za = (a - prm.mu) / prm.sigma;
  const zb = (b - prm.mu) / prm.sigma;
  const Fa = D.cdf(a);
  const Fb = D.cdf(b);

  return (
    <WidgetFrame
      title="Continuous distribution explorer"
      controls={
        <>
          <Segmented label="Family" value={family} onChange={chooseFamily} options={FAMILIES} />
          <Segmented
            label="Show"
            value={view}
            onChange={setView}
            options={[
              { value: "pdf", label: "PDF f(x)" },
              { value: "cdf", label: "CDF F(x)" },
            ]}
          />
          {family === "normal" && (
            <>
              <Slider label="Mean μ" value={prm.mu} min={-5} max={5} step={0.1} onChange={(v) => set({ mu: v })} format={(v) => v.toFixed(1)} />
              <Slider label="SD σ" value={prm.sigma} min={0.3} max={3} step={0.05} onChange={(v) => set({ sigma: v })} format={(v) => v.toFixed(2)} />
            </>
          )}
          {family === "exponential" && (
            <Slider label="Rate λ (per h)" value={prm.rate} min={0.1} max={3} step={0.05} onChange={(v) => set({ rate: v })} format={(v) => v.toFixed(2)} />
          )}
          {family === "uniform" && (
            <>
              <Slider label="Lower a₀ (mm)" value={prm.lo} min={0} max={9} step={0.1} onChange={(v) => set({ lo: v, hi: Math.max(prm.hi, v + 0.5) })} format={(v) => v.toFixed(1)} />
              <Slider label="Upper b₀ (mm)" value={prm.hi} min={1} max={10} step={0.1} onChange={(v) => set({ hi: v, lo: Math.min(prm.lo, v - 0.5) })} format={(v) => v.toFixed(1)} />
            </>
          )}
          {family === "gamma" && (
            <>
              <Slider label="Shape k" value={prm.shape} min={1} max={10} step={0.1} onChange={(v) => set({ shape: v })} format={(v) => v.toFixed(1)} />
              <Slider label="Scale θ (h)" value={prm.scale} min={0.2} max={4} step={0.1} onChange={(v) => set({ scale: v })} format={(v) => v.toFixed(1)} />
            </>
          )}
          {family === "weibull" && (
            <>
              <Slider label="Shape k" value={prm.wShape} min={0.7} max={5} step={0.05} onChange={(v) => set({ wShape: v })} format={(v) => v.toFixed(2)} />
              <Slider label="Scale λ (yr)" value={prm.wScale} min={0.5} max={10} step={0.1} onChange={(v) => set({ wScale: v })} format={(v) => v.toFixed(1)} />
            </>
          )}
          <Slider label="From a" value={a} min={xMin} max={xMax} step={step} onChange={(v) => setAB([v, Math.max(v, b)])} format={(v) => v.toFixed(2)} />
          <Slider label="To b" value={b} min={xMin} max={xMax} step={step} onChange={(v) => setAB([Math.min(a, v), v])} format={(v) => v.toFixed(2)} />
        </>
      }
      caption={
        <>
          Move a and b: the shaded area under the PDF is P(a &lt; X &lt; b), and on the CDF view it is the rise F(b) − F(a) (the
          marked vertical gap). {family === "normal" && "For the normal, put a and b at z = ±1.96 and the area is 95%, whatever μ and σ are."}
          {family === "weibull" && " Weibull shape k < 1 models early failures, k = 1 is the memoryless exponential, k > 1 models wear-out."}
          {family === "gamma" && " A gamma with whole-number k is the waiting time for the k-th event of a Poisson process."}
          {family === "exponential" && " The exponential forgets: the chance of waiting t more hours does not depend on how long you have already waited."}
        </>
      }
    >
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full text-ink" role="img" aria-label={`${D.label} ${view.toUpperCase()} from ${fmt(xMin, 2)} to ${fmt(xMax, 2)}, shaded between ${fmt(a, 2)} and ${fmt(b, 2)}`}>
        <defs>
          <pattern id={hatch} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="6" height="6" fill={ACC} fillOpacity={0.18} />
            <line x1="0" y1="0" x2="0" y2="6" stroke={ACC} strokeWidth="1.6" strokeOpacity={0.7} />
          </pattern>
        </defs>
        {yTicks.map((t) => (
          <g key={`y${t}`}>
            <line x1={PAD_L} x2={W - PAD_R} y1={Y(t)} y2={Y(t)} stroke="currentColor" strokeOpacity={0.1} />
            <text x={PAD_L - 5} y={Y(t) + 3} textAnchor="end" fontSize="10" fill="currentColor" fillOpacity={0.6}>
              {Number(t.toPrecision(3))}
            </text>
          </g>
        ))}
        {xTicks.map((t) => (
          <text key={`x${t}`} x={X(t)} y={H - PAD_B + 13} textAnchor="middle" fontSize="10" fill="currentColor" fillOpacity={0.7}>
            {Number(t.toPrecision(4))}
          </text>
        ))}
        <line x1={PAD_L} x2={W - PAD_R} y1={Y(0)} y2={Y(0)} stroke="currentColor" strokeOpacity={0.5} />
        {shade && <path d={shade} fill={`url(#${hatch})`} stroke="none" />}
        <path d={curve} fill="none" stroke={view === "pdf" ? "currentColor" : ACC} strokeWidth={2.2} />
        {/* a and b markers */}
        {[a, b].map((x, i) => (
          <g key={i}>
            <line x1={X(x)} x2={X(x)} y1={PAD_T} y2={Y(0)} stroke={ACC} strokeWidth={1.2} strokeDasharray="4 3" />
            <text x={X(x)} y={PAD_T + 9} textAnchor="middle" fontSize="11" fill={ACC} fontWeight={600}>
              {i === 0 ? "a" : "b"}
            </text>
          </g>
        ))}
        {view === "cdf" && (
          <g>
            <line x1={X(a)} x2={W - PAD_R} y1={Y(Fa)} y2={Y(Fa)} stroke={MARK} strokeOpacity={0.6} strokeDasharray="2 3" />
            <line x1={X(b)} x2={W - PAD_R} y1={Y(Fb)} y2={Y(Fb)} stroke={MARK} strokeOpacity={0.6} strokeDasharray="2 3" />
            <line x1={W - PAD_R - 6} x2={W - PAD_R - 6} y1={Y(Fa)} y2={Y(Fb)} stroke={MARK} strokeWidth={4} />
            <circle cx={X(a)} cy={Y(Fa)} r={3.5} fill={MARK} />
            <circle cx={X(b)} cy={Y(Fb)} r={3.5} fill={MARK} />
          </g>
        )}
        {view === "pdf" && (
          <g>
            <line x1={X(D.mean)} x2={X(D.mean)} y1={Y(0)} y2={Y(0) + 6} stroke={MARK} strokeWidth={2} />
            <text x={X(D.mean)} y={Y(0) - 4} textAnchor="middle" fontSize="9" fill={MARK}>
              mean
            </text>
          </g>
        )}
        <text x={(PAD_L + W - PAD_R) / 2} y={H - 3} textAnchor="middle" fontSize="10" fill="currentColor" fillOpacity={0.7}>
          {U.xLabel}
        </text>
      </svg>

      <div className="mt-3 grid grid-cols-1 gap-2 text-sm sm:grid-cols-3">
        <div className="rounded-xl border border-line p-2.5">
          <div className="text-xs text-muted">Shaded probability</div>
          <Tex tex={`P(${fmt(a, 2)} < X < ${fmt(b, 2)}) = ${fmt(pr, 4)}`} />
          <div className="mt-0.5 text-xs text-muted">
            <Tex tex={`F(b) - F(a) = ${fmt(Fb, 4)} - ${fmt(Fa, 4)}`} />
          </div>
        </div>
        <div className="rounded-xl border border-line p-2.5">
          <div className="text-xs text-muted">Mean</div>
          <Tex tex={`E[X] = ${D.meanTex} = ${fmt(D.mean)}\\text{${U.x}}`} />
        </div>
        <div className="rounded-xl border border-line p-2.5">
          <div className="text-xs text-muted">Standard deviation</div>
          <Tex tex={`\\sigma_X = ${D.sdTex} = ${fmt(D.sd)}\\text{${U.x}}`} />
        </div>
      </div>
      {family === "normal" && (
        <div className="mt-2 rounded-xl border border-line p-2.5 text-sm">
          <span className="mr-2 text-xs text-muted">z-scores</span>
          <Tex tex={`z_a = \\frac{a-\\mu}{\\sigma} = ${fmt(za, 2)},\\quad z_b = ${fmt(zb, 2)},\\quad \\Phi(z_b) - \\Phi(z_a) = ${fmt(pr, 4)}`} />
        </div>
      )}
      <div className="mt-2 overflow-x-auto text-xs text-muted">
        PDF: <Tex tex={`f(x) = ${D.pdfTex}`} />
      </div>
    </WidgetFrame>
  );
}

function ticks(lo: number, hi: number, target: number): number[] {
  const span = hi - lo;
  if (!(span > 0)) return [lo];
  const raw = span / target;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw;
  const out: number[] = [];
  for (let t = Math.ceil(lo / step) * step; t <= hi + 1e-9; t += step) out.push(Number(t.toPrecision(8)));
  return out;
}
