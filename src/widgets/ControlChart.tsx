import { useMemo, useState } from "react";
import { Tex } from "@/components/math/Tex";
import { Segmented, Slider, WidgetFrame } from "./WidgetFrame";
import { arl, niceTicks, pSignalProb, scale, shiftedP, simulateP, simulateXbar, xbarSignalProb } from "./engstats";

type Chart = "xbar" | "p";

const W = 400;
const H = 230;
const M = { l: 44, r: 34, t: 12, b: 26 };
const COUNT = 30;
const MU = 10; // mm, nominal shaft diameter
const SIGMA = 0.02; // mm
const P0 = 0.05; // nominal fraction defective
const btn = "cursor-pointer rounded-lg border border-line px-2.5 py-1 text-xs text-muted hover:text-ink";

/**
 * Shewhart control chart (X-bar or p) for a simulated process, with a mean
 * shift that starts at a chosen subgroup and the resulting average run length.
 */
export default function ControlChart({ chart: c0 = "xbar" }: { chart?: Chart }) {
  const [chart, setChart] = useState<Chart>(c0);
  const [shift, setShift] = useState(1);
  const [k, setK] = useState(16);
  const [n, setN] = useState(5);
  const [pn, setPn] = useState(200);
  const [seed, setSeed] = useState(1);

  const data = useMemo(
    () =>
      chart === "xbar"
        ? simulateXbar({ mu: MU, sigma: SIGMA, n, count: COUNT, shift, shiftAt: k - 1, seed })
        : simulateP({ p0: P0, n: pn, count: COUNT, shift, shiftAt: k - 1, seed }),
    [chart, n, pn, shift, k, seed],
  );

  const pSig = chart === "xbar" ? xbarSignalProb(shift, n) : pSignalProb(P0, pn, shiftedP(P0, pn, shift));
  const pSig0 = chart === "xbar" ? xbarSignalProb(0, n) : pSignalProb(P0, pn, P0);
  const ARL = arl(pSig);
  const ARL0 = arl(pSig0);
  const firstOut = data.points.find((p) => p.out && p.i >= k - 1);
  const falseAlarms = data.points.filter((p) => p.out && p.i < k - 1).length;

  const vals = data.points.map((p) => p.value);
  const half = Math.max(data.ucl - data.center, ...vals.map((v) => Math.abs(v - data.center))) * 1.15;
  const y0 = chart === "p" ? Math.max(0, data.center - half) : data.center - half;
  const y1 = data.center + half;
  const sx = scale(0.5, COUNT + 0.5, M.l, W - M.r);
  const sy = scale(y0, y1, H - M.b, M.t);
  const dec = 3;
  const yt = niceTicks(y0, y1, 5);
  const unit = chart === "xbar" ? "mm" : "";
  const fmtArl = (a: number) => (Number.isFinite(a) ? (a >= 1000 ? a.toFixed(0) : a.toFixed(1)) : "∞");

  const lineLabel = (y: number, text: string, color: string) => (
    <>
      <line x1={M.l} x2={W - M.r} y1={sy(y)} y2={sy(y)} stroke={color} strokeWidth={1.2} strokeDasharray={text === "CL" ? undefined : "5 3"} />
      <text x={W - M.r + 3} y={sy(y) + 3} fontSize={9} fill={color}>
        {text}
      </text>
    </>
  );

  return (
    <WidgetFrame
      title={chart === "xbar" ? "X̄ control chart" : "p control chart"}
      controls={
        <>
          <Segmented
            label="Chart"
            value={chart}
            onChange={setChart}
            options={[
              { value: "xbar", label: "X̄ (shaft diameter)" },
              { value: "p", label: "p (fraction defective)" },
            ]}
          />
          <Slider label="Mean shift" value={shift} min={0} max={3} step={0.25} onChange={setShift} format={(v) => `${v.toFixed(2)} σ`} />
          <Slider label="Shift at subgroup" value={k} min={1} max={COUNT} step={1} onChange={setK} format={(v) => `k = ${v}`} />
          {chart === "xbar" ? (
            <Slider label="Subgroup size n" value={n} min={2} max={10} step={1} onChange={setN} />
          ) : (
            <Slider label="Subgroup size n" value={pn} min={50} max={500} step={50} onChange={setPn} />
          )}
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="w-28 shrink-0 text-muted">Sample</span>
            <button type="button" className={btn} onClick={() => setSeed((s) => s + 1)}>
              New sample
            </button>
          </div>
        </>
      }
      caption={
        <div className="space-y-1 text-sm">
          <p>
            {chart === "xbar" ? (
              <Tex
                tex={`\\text{UCL, LCL} = \\mu_0 \\pm 3\\frac{\\sigma}{\\sqrt n} = ${MU} \\pm ${((3 * SIGMA) / Math.sqrt(n)).toFixed(4)}\\ \\text{mm}`}
              />
            ) : (
              <Tex
                tex={`\\text{UCL, LCL} = p_0 \\pm 3\\sqrt{\\tfrac{p_0(1-p_0)}{n}} = ${data.ucl.toFixed(4)},\\ ${data.lcl.toFixed(4)}`}
              />
            )}
          </p>
          <p>
            <Tex tex={`\\text{ARL} = \\frac{1}{P(\\text{signal})} = \\frac{1}{${pSig.toPrecision(3)}} \\approx ${fmtArl(ARL).replace("∞", "\\infty")}\\ \\text{subgroups}`} />
            <span className="text-muted"> (in control: ARL₀ ≈ {fmtArl(ARL0)})</span>
          </p>
          <p className="font-mono text-xs text-ink">
            first signal after the shift: {firstOut ? `subgroup ${firstOut.i + 1} (${firstOut.i - (k - 1) + 1} after it starts)` : "none in this run"} ·
            false alarms before it: {falseAlarms}
          </p>
          <p className="text-muted">
            Move the shift slider and press “New sample” a few times. A 3σ chart almost never cries wolf (ARL₀ ≈ 370), but
            it also needs many subgroups to notice a small shift; a bigger subgroup size n catches it sooner. Flagged
            points are drawn as red diamonds.
          </p>
        </div>
      }
    >
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`Control chart of ${COUNT} subgroups with center line and 3 sigma limits`}>
        {yt.map((t) => (
          <g key={t}>
            <line x1={M.l} x2={W - M.r} y1={sy(t)} y2={sy(t)} stroke="currentColor" className="text-line" strokeWidth={0.5} />
            <text x={M.l - 4} y={sy(t) + 3} textAnchor="end" fontSize={8.5} fill="currentColor" className="text-muted">
              {t.toFixed(dec)}
            </text>
          </g>
        ))}
        {k > 1 && shift > 0 && (
          <rect x={sx(k - 0.5)} y={M.t} width={sx(COUNT + 0.5) - sx(k - 0.5)} height={H - M.b - M.t} fill="#FFB36B" opacity={0.08} />
        )}
        {shift > 0 && (
          <text x={sx(k - 0.5) + 3} y={M.t + 9} fontSize={8.5} fill="#FFB36B">
            shift +{shift.toFixed(2)}σ →
          </text>
        )}
        {lineLabel(data.ucl, "UCL", "#FF6B6B")}
        {lineLabel(data.center, "CL", "var(--accent)")}
        {lineLabel(data.lcl, "LCL", "#FF6B6B")}
        <polyline
          points={data.points.map((p) => `${sx(p.i + 1)},${sy(p.value)}`).join(" ")}
          fill="none"
          stroke="#7ED6FF"
          strokeWidth={1}
          opacity={0.7}
        />
        {data.points.map((p) =>
          p.out ? (
            <path
              key={p.i}
              d={`M ${sx(p.i + 1)} ${sy(p.value) - 6} l 6 6 l -6 6 l -6 -6 z`}
              fill="#FF6B6B"
              stroke="#F0F0F0"
              strokeWidth={1}
            >
              <title>{`Subgroup ${p.i + 1}: ${p.value.toFixed(4)} ${unit} — out of control`}</title>
            </path>
          ) : (
            <circle key={p.i} cx={sx(p.i + 1)} cy={sy(p.value)} r={3} fill="#7ED6FF">
              <title>{`Subgroup ${p.i + 1}: ${p.value.toFixed(4)} ${unit}`}</title>
            </circle>
          ),
        )}
        {[1, 5, 10, 15, 20, 25, 30].map((t) => (
          <text key={t} x={sx(t)} y={H - M.b + 12} textAnchor="middle" fontSize={9} fill="currentColor" className="text-muted">
            {t}
          </text>
        ))}
        <text x={(M.l + W - M.r) / 2} y={H - 3} textAnchor="middle" fontSize={9} fill="currentColor" className="text-muted">
          subgroup
        </text>
        <text x={10} y={(H - M.b) / 2} fontSize={9} fill="currentColor" className="text-muted" textAnchor="middle" transform={`rotate(-90 10 ${(H - M.b) / 2})`}>
          {chart === "xbar" ? "subgroup mean x̄ (mm)" : "fraction defective p̂"}
        </text>
      </svg>
    </WidgetFrame>
  );
}
