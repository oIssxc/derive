import { useId, useState } from "react";
import { Tex } from "@/components/math/Tex";
import { Segmented, Slider, WidgetFrame } from "./WidgetFrame";
import { discreteDist, discreteRange, type DiscreteFamily, type DiscreteParams } from "./prob";

/**
 * PMF / CDF bar chart for the four standard discrete families, with a shaded
 * range a..b, P(a <= X <= b) and mean / variance readouts.
 */
const FAMILIES: { value: DiscreteFamily; label: string }[] = [
  { value: "binomial", label: "Binomial" },
  { value: "geometric", label: "Geometric" },
  { value: "poisson", label: "Poisson" },
  { value: "hypergeometric", label: "Hypergeometric" },
];

const DEFAULT: DiscreteParams = { n: 20, p: 0.3, lambda: 4, N: 40, K: 12 };
const DEFAULT_N_HYPER = 10;

const W = 560;
const H = 260;
const PAD_L = 40;
const PAD_R = 10;
const PAD_T = 12;
const PAD_B = 30;
const ACC = "var(--accent)";

function defaultRange(f: DiscreteFamily, prm: DiscreteParams): [number, number] {
  const D = discreteDist(f, prm);
  const m = D.mean;
  const s = Math.sqrt(D.variance);
  const lo = Math.max(D.kMin, Math.round(m - s));
  const hi = Math.min(D.kMax, Math.round(m + s));
  return [lo, hi];
}

function clamp(x: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, x));
}

export default function DiscreteDistribution({ family: family0 = "binomial" }: { family?: DiscreteFamily }) {
  const init = { ...DEFAULT, n: family0 === "hypergeometric" ? DEFAULT_N_HYPER : DEFAULT.n };
  const [family, setFamily] = useState<DiscreteFamily>(family0);
  const [prm, setPrm] = useState<DiscreteParams>(init);
  const [range, setRange] = useState<[number, number]>(() => defaultRange(family0, init));
  const [view, setView] = useState<"pmf" | "cdf">("pmf");
  const hatchId = `dd-hatch-${useId().replace(/:/g, "")}`;

  const D = discreteDist(family, prm);
  const a = clamp(Math.min(range[0], range[1]), D.kMin, D.kMax);
  const b = clamp(Math.max(range[0], range[1]), D.kMin, D.kMax);
  const pr = discreteRange(D, a, b);

  const set = (patch: Partial<DiscreteParams>) => setPrm((q) => ({ ...q, ...patch }));
  const chooseFamily = (f: DiscreteFamily) => {
    const next = { ...prm, n: f === "hypergeometric" ? Math.min(prm.n, DEFAULT_N_HYPER) : f === "binomial" && family === "hypergeometric" ? DEFAULT.n : prm.n };
    setFamily(f);
    setPrm(next);
    setRange(defaultRange(f, next));
  };

  // Bars
  const ks: number[] = [];
  for (let k = D.kMin; k <= D.kMax; k++) ks.push(k);
  const pmf = ks.map((k) => D.pmf(k));
  const cdf: number[] = [];
  let run = 0;
  for (const p of pmf) {
    run += p;
    cdf.push(Math.min(1, run));
  }
  const vals = view === "pmf" ? pmf : cdf;
  const yMax = view === "pmf" ? Math.max(...pmf, 1e-6) * 1.12 : 1.05;
  const plotW = W - PAD_L - PAD_R;
  const plotH = H - PAD_T - PAD_B;
  const slot = plotW / ks.length;
  const barW = Math.max(1, slot * 0.78);
  const xOf = (k: number) => PAD_L + (k - D.kMin + 0.5) * slot;
  const yOf = (v: number) => PAD_T + plotH * (1 - v / yMax);
  const labelEvery = Math.max(1, Math.ceil(ks.length / 14));
  const yTicks = view === "pmf" ? niceTicks(yMax) : [0, 0.25, 0.5, 0.75, 1];

  const N = prm.N;
  const sd = Math.sqrt(D.variance);

  return (
    <WidgetFrame
      title="Discrete distribution explorer"
      controls={
        <>
          <Segmented label="Family" value={family} onChange={chooseFamily} options={FAMILIES} />
          <Segmented
            label="Show"
            value={view}
            onChange={setView}
            options={[
              { value: "pmf", label: "PMF P(X = k)" },
              { value: "cdf", label: "CDF P(X ≤ k)" },
            ]}
          />
          {family === "binomial" && (
            <>
              <Slider label="Trials n" value={prm.n} min={1} max={40} onChange={(v) => set({ n: v })} />
              <Slider label="Success p" value={prm.p} min={0.01} max={0.99} step={0.01} onChange={(v) => set({ p: v })} format={(v) => v.toFixed(2)} />
            </>
          )}
          {family === "geometric" && (
            <Slider label="Success p" value={prm.p} min={0.05} max={0.95} step={0.01} onChange={(v) => set({ p: v })} format={(v) => v.toFixed(2)} />
          )}
          {family === "poisson" && (
            <Slider label="Rate λ (per interval)" value={prm.lambda} min={0.2} max={20} step={0.1} onChange={(v) => set({ lambda: v })} format={(v) => v.toFixed(1)} />
          )}
          {family === "hypergeometric" && (
            <>
              <Slider
                label="Lot size N"
                value={N}
                min={5}
                max={60}
                onChange={(v) => set({ N: v, K: Math.min(prm.K, v), n: Math.min(prm.n, v) })}
              />
              <Slider label="Defective K" value={Math.min(prm.K, N)} min={0} max={N} onChange={(v) => set({ K: v })} />
              <Slider label="Sample n" value={Math.min(prm.n, N)} min={1} max={N} onChange={(v) => set({ n: v })} />
            </>
          )}
          <Slider label="From a" value={a} min={D.kMin} max={D.kMax} onChange={(v) => setRange([v, Math.max(v, b)])} />
          <Slider label="To b" value={b} min={D.kMin} max={D.kMax} onChange={(v) => setRange([Math.min(a, v), v])} />
        </>
      }
      caption={
        <>
          Drag a and b to shade a range of outcomes; the readout adds up the shaded bars. Change the parameters and watch the mean
          (dashed line) and the spread follow the formulas. Switch to the CDF: P(a ≤ X ≤ b) is the jump F(b) − F(a − 1).
          {family === "geometric" && " X counts trials up to and including the first success."}
          {family === "hypergeometric" && " Hypergeometric: draw n items without replacement from a lot of N with K defective; X counts defectives drawn."}
        </>
      }
    >
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full text-ink" role="img" aria-label={`${D.label} ${view.toUpperCase()} bar chart, k from ${D.kMin} to ${D.kMax}, shaded from ${a} to ${b}`}>
        <defs>
          <pattern id={hatchId} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="5" stroke="var(--accent)" strokeWidth="2" />
          </pattern>
        </defs>
        {yTicks.map((t) => (
          <g key={t}>
            <line x1={PAD_L} x2={W - PAD_R} y1={yOf(t)} y2={yOf(t)} stroke="currentColor" strokeOpacity={0.1} />
            <text x={PAD_L - 5} y={yOf(t) + 3} textAnchor="end" fontSize="10" fill="currentColor" fillOpacity={0.6}>
              {t.toFixed(t < 0.1 && t > 0 ? 3 : 2)}
            </text>
          </g>
        ))}
        {ks.map((k, i) => {
          const v = vals[i] ?? 0;
          const inR = k >= a && k <= b;
          const y = yOf(v);
          return (
            <g key={k}>
              <rect
                x={xOf(k) - barW / 2}
                y={y}
                width={barW}
                height={Math.max(0, PAD_T + plotH - y)}
                fill={inR ? `url(#${hatchId})` : "currentColor"}
                fillOpacity={inR ? 1 : 0.28}
                stroke={inR ? ACC : "none"}
                strokeWidth={1}
              >
                <title>{`k = ${k}: ${view === "pmf" ? "P(X = k)" : "P(X ≤ k)"} = ${v.toFixed(4)}`}</title>
              </rect>
              {(k - D.kMin) % labelEvery === 0 && (
                <text x={xOf(k)} y={H - PAD_B + 13} textAnchor="middle" fontSize="10" fill="currentColor" fillOpacity={0.7}>
                  {k}
                </text>
              )}
            </g>
          );
        })}
        {view === "pmf" && (
          <g>
            <line x1={xOf(D.mean)} x2={xOf(D.mean)} y1={PAD_T} y2={PAD_T + plotH} stroke="#e8a33d" strokeWidth={1.5} strokeDasharray="5 4" />
            <text x={xOf(D.mean) + 4} y={PAD_T + 10} fontSize="10" fill="#e8a33d">
              mean
            </text>
          </g>
        )}
        <line x1={PAD_L} x2={W - PAD_R} y1={PAD_T + plotH} y2={PAD_T + plotH} stroke="currentColor" strokeOpacity={0.5} />
        <text x={(PAD_L + W - PAD_R) / 2} y={H - 3} textAnchor="middle" fontSize="10" fill="currentColor" fillOpacity={0.7}>
          k (number of {family === "poisson" ? "events" : family === "geometric" ? "trials" : family === "hypergeometric" ? "defectives drawn" : "successes"})
        </text>
      </svg>

      <div className="mt-3 grid grid-cols-1 gap-2 text-sm sm:grid-cols-3">
        <div className="rounded-xl border border-line p-2.5">
          <div className="text-xs text-muted">Shaded probability</div>
          <Tex tex={`P(${a} \\le X \\le ${b}) = ${pr.toFixed(4)}`} />
        </div>
        <div className="rounded-xl border border-line p-2.5">
          <div className="text-xs text-muted">Mean</div>
          <Tex tex={`E[X] = ${D.meanTex} = ${D.mean.toFixed(3)}`} />
        </div>
        <div className="rounded-xl border border-line p-2.5">
          <div className="text-xs text-muted">Variance (SD {sd.toFixed(3)})</div>
          <Tex tex={`\\operatorname{Var}X = ${D.varTex} = ${D.variance.toFixed(3)}`} />
        </div>
      </div>
      <div className="mt-2 overflow-x-auto text-xs text-muted">
        PMF: <Tex tex={`P(X = k) = ${D.pmfTex}`} />
      </div>
    </WidgetFrame>
  );
}

function niceTicks(max: number): number[] {
  const raw = max / 4;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw;
  const out: number[] = [];
  for (let t = 0; t <= max + 1e-12; t += step) out.push(Number(t.toPrecision(6)));
  return out;
}
