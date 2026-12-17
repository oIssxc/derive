import { useState } from "react";
import { Tex } from "@/components/math/Tex";
import { Segmented, WidgetFrame } from "./WidgetFrame";
import { chebyshevHalfWidth, emptyRun, experimentInfo, extendRun, mulberry32, type Experiment, type RunState } from "./sampling";

const btn =
  "inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line px-2.5 py-1 text-xs text-ink hover:border-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-50";
const W = 600;
const H = 280;
const PAD = { l: 48, r: 14, t: 14, b: 34 };
const LEVEL = 0.95; // Chebyshev band holds with probability at least 95%: k = 1/√0.05 ≈ 4.47
const START = 10;
const CAP = 1_000_000;

const fmt = (x: number, d = 4) => (Math.abs(x) < 0.5 * 10 ** -d ? (0).toFixed(d) : x.toFixed(d));
const rngFor = (seed: number, chunk: number) => mulberry32(seed * 1_000_003 + chunk * 7919 + 1);

function start(e: Experiment, seed: number): { run: RunState; chunk: number } {
  return { run: extendRun(emptyRun(), START, e, rngFor(seed, 0)), chunk: 1 };
}

/** Law of large numbers: the running proportion of heads (or mean die roll) against the number of trials, on a log axis, inside a Chebyshev band. */
export default function LawOfLargeNumbers({ experiment = "coin" }: { experiment?: Experiment }) {
  const [e, setE] = useState<Experiment>(experiment === "die" ? "die" : "coin");
  const [seed, setSeed] = useState(1);
  const [state, setState] = useState(() => start(e, 1));
  const { run, chunk } = state;
  const info = experimentInfo(e);

  const runMore = () => {
    const more = Math.min(CAP, run.n * 10) - run.n;
    if (more <= 0) return;
    setState({ run: extendRun(run, more, e, rngFor(seed, chunk)), chunk: chunk + 1 });
  };
  const reset = (ex = e) => {
    const s = seed + 1;
    setSeed(s);
    setState(start(ex, s));
  };

  const est = run.n ? run.sum / run.n : NaN;
  const err = est - info.mu;
  const half = chebyshevHalfWidth(info.sigma, run.n, LEVEL);
  const k = 1 / Math.sqrt(1 - LEVEL);

  const decades = Math.max(2, Math.ceil(Math.log10(Math.max(run.n, 10)) - 1e-9));
  const sx = (n: number) => PAD.l + (Math.log10(n) / decades) * (W - PAD.l - PAD.r);
  const sy = (y: number) => H - PAD.b - ((y - info.lo) / (info.hi - info.lo)) * (H - PAD.t - PAD.b);
  const clampY = (y: number) => Math.min(info.hi, Math.max(info.lo, y));

  const upper: string[] = [];
  const lower: string[] = [];
  for (let i = 0; i <= 120; i++) {
    const n = 10 ** ((decades * i) / 120);
    const h = chebyshevHalfWidth(info.sigma, n, LEVEL);
    upper.push(`${sx(n).toFixed(1)},${sy(clampY(info.mu + h)).toFixed(1)}`);
    lower.unshift(`${sx(n).toFixed(1)},${sy(clampY(info.mu - h)).toFixed(1)}`);
  }
  const path = run.path.map((p) => `${sx(p.n).toFixed(1)},${sy(p.est).toFixed(1)}`).join(" ");
  const yTicks = e === "coin" ? [0, 0.25, 0.5, 0.75, 1] : [1, 2, 3, 3.5, 4, 5, 6];
  const what = e === "coin" ? "proportion of heads" : "mean of the rolls";

  return (
    <WidgetFrame
      title="Law of large numbers"
      controls={
        <>
          <Segmented
            label="Experiment"
            value={e}
            onChange={(v) => {
              setE(v);
              reset(v);
            }}
            options={[
              { value: "coin", label: "Coin (heads = 1)" },
              { value: "die", label: "Die" },
            ]}
          />
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="w-28 shrink-0 text-muted">trials</span>
            <button type="button" className={btn} onClick={runMore} disabled={run.n >= CAP}>
              Run more (×10)
            </button>
            <button type="button" className={btn} onClick={() => reset()}>
              Reset (new sample)
            </button>
          </div>
        </>
      }
      caption={
        <p>
          Press “Run more” a few times. The running {what} wanders early on, then settles toward the true value{" "}
          <Tex tex={`\\mu = ${info.mu}`} />. The shaded Chebyshev band <Tex tex={`\\mu \\pm k\\sigma/\\sqrt N`} /> with{" "}
          <Tex tex={`k = 1/\\sqrt{0.05} \\approx ${k.toFixed(2)}`} /> holds the estimate with probability at least 95% at each N, and it shrinks like{" "}
          <Tex tex="1/\sqrt N" />.
        </p>
      }
    >
      <div className="space-y-2">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="mx-auto block h-auto w-full max-w-[600px]"
          role="img"
          aria-label={`Running ${what} after ${run.n} trials is ${fmt(est)}; true value ${info.mu}`}
        >
          <polygon points={[...upper, ...lower].join(" ")} fill="var(--accent)" fillOpacity={0.12} stroke="var(--accent)" strokeOpacity={0.4} strokeDasharray="4 3" />
          <g fontSize={12} fill="currentColor" className="text-muted">
            {yTicks.map((v) => (
              <g key={v}>
                <line x1={PAD.l - 4} x2={W - PAD.r} y1={sy(v)} y2={sy(v)} stroke="currentColor" opacity={0.12} />
                <text x={PAD.l - 7} y={sy(v) + 4} textAnchor="end">
                  {v}
                </text>
              </g>
            ))}
            {Array.from({ length: decades + 1 }, (_, d) => (
              <g key={d}>
                <line x1={sx(10 ** d)} x2={sx(10 ** d)} y1={PAD.t} y2={H - PAD.b + 4} stroke="currentColor" opacity={0.12} />
                <text x={sx(10 ** d)} y={H - PAD.b + 17} textAnchor="middle">
                  {(10 ** d).toLocaleString("en-US")}
                </text>
              </g>
            ))}
            <text x={W - PAD.r} y={H - 3} textAnchor="end" fontSize={11}>
              number of trials N (log scale)
            </text>
          </g>
          <line x1={PAD.l} x2={W - PAD.r} y1={sy(info.mu)} y2={sy(info.mu)} stroke="#FFB36B" strokeWidth={2} strokeDasharray="8 4" />
          <text x={W - PAD.r - 2} y={sy(info.mu) - 6} textAnchor="end" fontSize={12} fill="#FFB36B">
            true value μ = {info.mu}
          </text>
          <polyline points={path} fill="none" stroke="var(--accent)" strokeWidth={2} />
          {run.path.length > 0 && <circle cx={sx(run.n)} cy={sy(est)} r={4} fill="var(--accent)" />}
        </svg>
        <div className="grid grid-cols-1 gap-x-6 gap-y-1 px-1 font-mono text-xs text-ink sm:grid-cols-2">
          <span>trials N = {run.n.toLocaleString("en-US")}</span>
          <span>
            estimate = {fmt(est)} ({info.quantity})
          </span>
          <span>
            error = {err >= 0 ? "+" : ""}
            {fmt(err)} ({Math.abs(err) <= half ? "inside" : "outside"} the band)
          </span>
          <span>band half-width kσ/√N = {fmt(half)}</span>
        </div>
      </div>
    </WidgetFrame>
  );
}
