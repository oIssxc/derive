import { useMemo, useState } from "react";
import { Tex } from "@/components/math/Tex";
import { Segmented, Slider, WidgetFrame } from "./WidgetFrame";
import { ciCritical, intervalsFor, mulberry32, niceTicks, normalSamples, type CiKind } from "./sampling";

const btn =
  "inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line px-2.5 py-1 text-xs text-ink hover:border-[var(--accent)]";
const MU = 500; // g
const SIGMA = 10; // g
const COUNT = 100;
const MAX_N = 50;
const W = 600;
const ROW = 3.6;
const PAD = { l: 34, r: 14, t: 22, b: 32 };
const H = PAD.t + COUNT * ROW + PAD.b;
const MISS = "#FF5C7A";

/** Confidence-interval coverage: 100 samples from a normal population, their intervals, and how many capture μ. */
export default function CiCoverage({ kind: initial = "t" }: { kind?: CiKind }) {
  const [kind, setKind] = useState<CiKind>(initial === "z" ? "z" : "t");
  const [conf, setConf] = useState(95);
  const [n, setN] = useState(10);
  const [seed, setSeed] = useState(1);
  const samples = useMemo(() => normalSamples(COUNT, MAX_N, MU, SIGMA, mulberry32(seed * 2654435761)), [seed]);
  const ivs = useMemo(() => intervalsFor(samples, n, conf / 100, kind, MU, SIGMA), [samples, n, conf, kind]);
  const crit = ciCritical(kind, conf / 100, n);
  const covered = ivs.filter((iv) => iv.covers).length;
  const avgWidth = ivs.reduce((s, iv) => s + (iv.hi - iv.lo), 0) / ivs.length;

  const R = Math.max(SIGMA, ...ivs.map((iv) => Math.max(MU - iv.lo, iv.hi - MU))) * 1.04;
  const lo = MU - R, hi = MU + R;
  const sx = (x: number) => PAD.l + ((x - lo) / (hi - lo)) * (W - PAD.l - PAD.r);
  const rowY = (i: number) => PAD.t + (i + 0.5) * ROW;
  const critTex = kind === "z" ? `z_{${((1 - conf / 100) / 2).toFixed(3)}}` : `t_{${((1 - conf / 100) / 2).toFixed(3)},\\,${n - 1}}`;
  const formula = kind === "z" ? "\\bar x \\pm z_{\\alpha/2}\\,\\sigma/\\sqrt n" : "\\bar x \\pm t_{\\alpha/2,\\,n-1}\\,s/\\sqrt n";

  return (
    <WidgetFrame
      title="Confidence-interval coverage"
      controls={
        <>
          <Segmented
            label="Interval"
            value={kind}
            onChange={setKind}
            options={[
              { value: "t", label: "t (σ unknown)" },
              { value: "z", label: "z (σ known)" },
            ]}
          />
          <Slider label="confidence" value={conf} min={80} max={99} onChange={setConf} format={(v) => `${v}%`} />
          <Slider label="sample size n" value={n} min={3} max={50} onChange={setN} />
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="w-28 shrink-0 text-muted">data</span>
            <button type="button" className={btn} onClick={() => setSeed(seed + 1)}>
              New samples
            </button>
          </div>
        </>
      }
      caption={
        <div className="space-y-1">
          <p>
            Each line is the interval <Tex tex={formula} /> from one sample of n fill weights (true <Tex tex={`\\mu = ${MU}`} /> g,{" "}
            <Tex tex={`\\sigma = ${SIGMA}`} /> g). About {conf}% of them should catch μ; the misses are drawn in red with a ✕. Raise the confidence and watch the
            intervals widen; raise n and they shrink, but coverage stays near the nominal level. At n = 3, compare t (estimated s, much larger critical value)
            with z (the true σ).
          </p>
        </div>
      }
    >
      <div className="space-y-2">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="mx-auto block h-auto w-full max-w-[600px]"
          role="img"
          aria-label={`${COUNT} ${conf}% ${kind} confidence intervals with n = ${n}; ${covered} cover the true mean ${MU} grams and ${COUNT - covered} miss`}
        >
          <line x1={sx(MU)} x2={sx(MU)} y1={PAD.t - 6} y2={H - PAD.b} stroke="#FFB36B" strokeWidth={1.5} strokeDasharray="5 3" />
          <text x={sx(MU)} y={PAD.t - 9} textAnchor="middle" fontSize={12} fill="#FFB36B">
            μ = {MU} g
          </text>
          {ivs.map((iv, i) => {
            const y = rowY(i);
            const a = sx(iv.lo), b = sx(iv.hi);
            return iv.covers ? (
              <g key={i}>
                <line x1={a} x2={b} y1={y} y2={y} stroke="var(--accent)" strokeOpacity={0.75} strokeWidth={1.6} />
                <circle cx={sx(iv.mean)} cy={y} r={1.2} fill="var(--accent)" />
              </g>
            ) : (
              <g key={i}>
                <line x1={a} x2={b} y1={y} y2={y} stroke={MISS} strokeWidth={2.6} />
                <text x={PAD.l - 6} y={y + 3.5} textAnchor="end" fontSize={10} fontWeight={700} fill={MISS}>
                  ✕
                </text>
              </g>
            );
          })}
          <g fontSize={12} fill="currentColor" className="text-muted">
            <line x1={PAD.l} x2={W - PAD.r} y1={H - PAD.b} y2={H - PAD.b} stroke="currentColor" opacity={0.5} />
            {niceTicks(lo, hi, 6).map((v) => (
              <g key={v}>
                <line x1={sx(v)} x2={sx(v)} y1={H - PAD.b} y2={H - PAD.b + 4} stroke="currentColor" opacity={0.5} />
                <text x={sx(v)} y={H - PAD.b + 16} textAnchor="middle">
                  {v}
                </text>
              </g>
            ))}
            <text x={W - PAD.r} y={H - 3} textAnchor="end" fontSize={11}>
              fill weight (g)
            </text>
          </g>
        </svg>
        <div className="grid grid-cols-1 gap-x-6 gap-y-1 px-1 font-mono text-xs text-ink sm:grid-cols-3">
          <span>
            cover μ: {covered} / {COUNT} ({covered}%) vs nominal {conf}%
          </span>
          <span>
            critical value <Tex tex={`${critTex} = ${crit.toFixed(3)}`} />
          </span>
          <span>mean width = {avgWidth.toFixed(2)} g</span>
        </div>
      </div>
    </WidgetFrame>
  );
}
