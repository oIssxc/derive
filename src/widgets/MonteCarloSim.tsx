import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Pause, Play, RotateCcw } from "lucide-react";
import { Tex } from "@/components/math/Tex";
import { Segmented, Slider, WidgetFrame } from "./WidgetFrame";
import {
  dividerLinearSd,
  dividerVout,
  fractionOutside,
  histogram,
  mean,
  normalPdf,
  piStdErr,
  resistorSd,
  runningPi,
  sampleSd,
  scale,
  simulateDivider,
  throwDarts,
  type TolDist,
} from "./engstats";

type Mode = "pi" | "tolerance";
type ModeProps = { seed: number; onNewSample: () => void; modeSwitch: ReactNode };

const btn = "inline-flex cursor-pointer items-center gap-1 rounded-lg border border-line px-2.5 py-1 text-xs text-muted hover:text-ink";
const IN = "#7ED6FF";
const OUT = "#FFB36B";

function prefersReducedMotion() {
  return typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

// ---------------------------------------------------------------------------
// π from darts
// ---------------------------------------------------------------------------

const MAXN = 20000;
const DRAWN = 2500;

function PiMode({ seed, onNewSample, modeSwitch }: ModeProps) {
  const [count, setCount] = useState(() => (prefersReducedMotion() ? 1000 : 1));
  const [playing, setPlaying] = useState(() => !prefersReducedMotion());
  const darts = useMemo(() => throwDarts(MAXN, seed), [seed]);
  const est = useMemo(() => runningPi(darts.inside), [darts]);

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    const step = () => {
      setCount((c) => Math.min(MAXN, c + Math.max(1, Math.ceil(c * 0.02))));
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [playing]);
  useEffect(() => {
    if (count >= MAXN) setPlaying(false);
  }, [count]);

  const N = count;
  const piHat = est[N - 1] ?? 0;
  const hits = Math.round((piHat * N) / 4);
  const S = 220;
  const shown = Math.min(N, DRAWN);

  // error plot: |π̂ − π| vs N (log-log) with the 1/√N standard-error line
  const EW = 400;
  const EH = 150;
  const EM = { l: 40, r: 10, t: 8, b: 24 };
  const ex = scale(0, Math.log10(MAXN), EM.l, EW - EM.r);
  const ey = scale(0, -4, EM.t, EH - EM.b);
  const errPts = useMemo(() => {
    const out: string[] = [];
    for (let i = 0; i <= 200; i++) {
      const n = Math.round(10 ** ((Math.log10(MAXN) * i) / 200));
      if (n > N) break;
      const e = Math.max(1e-4, Math.abs((est[n - 1] ?? 0) - Math.PI));
      out.push(`${ex(Math.log10(n)).toFixed(1)},${ey(Math.log10(e)).toFixed(1)}`);
    }
    return out.join(" ");
  }, [est, N, ex, ey]);
  const sePts = `${ex(0)},${ey(Math.log10(piStdErr(1)))} ${ex(Math.log10(MAXN))},${ey(Math.log10(piStdErr(MAXN)))}`;

  return (
    <WidgetFrame
      title="Monte Carlo estimate of π"
      controls={
        <>
          {modeSwitch}
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="w-28 shrink-0 text-muted">Darts</span>
            <button type="button" className={btn} onClick={() => {
                if (!playing && N >= MAXN) setCount(1);
                setPlaying(!playing);
              }}
              aria-pressed={playing}
            >
              {playing ? <Pause className="size-3.5" /> : <Play className="size-3.5" />} {playing ? "Pause" : "Throw"}
            </button>
            <button
              type="button"
              className={btn}
              onClick={() => {
                setCount(1);
                onNewSample();
              }}
            >
              <RotateCcw className="size-3.5" /> New sample
            </button>
          </div>
          <Slider label="Darts N" value={N} min={1} max={MAXN} step={1} onChange={(v) => { setPlaying(false); setCount(v); }} format={(v) => v.toLocaleString("en-US")} />
        </>
      }
      caption={
        <div className="space-y-1 text-sm">
          <p>
            <Tex tex={`\\hat\\pi = 4\\cdot\\frac{${hits}}{${N}} = ${piHat.toFixed(4)},\\quad |\\hat\\pi-\\pi| = ${Math.abs(piHat - Math.PI).toFixed(4)},\\quad \\text{SE} = 4\\sqrt{\\tfrac{p(1-p)}{N}} = ${piStdErr(N).toFixed(4)}`} />
          </p>
          <p className="text-muted">
            Each dart lands uniformly in the unit square; the fraction inside the quarter circle estimates π/4. The error plot
            is log-log: the error wanders around the dashed 1/√N line, so 100 times more darts buys only one more correct
            digit. {N > DRAWN && `(Only the first ${DRAWN.toLocaleString("en-US")} darts are drawn.)`}
          </p>
        </div>
      }
    >
      <div className="grid gap-3 sm:grid-cols-[minmax(0,240px)_1fr] sm:items-center">
        <svg viewBox={`-6 -6 ${S + 12} ${S + 12}`} className="mx-auto w-full max-w-[240px]" role="img" aria-label={`${N} darts in the unit square, ${hits} inside the quarter circle`}>
          <rect x={0} y={0} width={S} height={S} fill="none" stroke="currentColor" className="text-muted" />
          <path d={`M 0 ${S} L 0 0 A ${S} ${S} 0 0 1 ${S} ${S} Z`} fill="var(--accent)" opacity={0.08} />
          <path d={`M 0 0 A ${S} ${S} 0 0 1 ${S} ${S}`} fill="none" stroke="var(--accent)" strokeWidth={1.5} />
          {Array.from({ length: shown }, (_, i) => {
            const x = (darts.xs[i] ?? 0) * S;
            const y = (1 - (darts.ys[i] ?? 0)) * S;
            return darts.inside[i] ? (
              <circle key={i} cx={x} cy={y} r={1.6} fill={IN} />
            ) : (
              <rect key={i} x={x - 1.5} y={y - 1.5} width={3} height={3} fill={OUT} />
            );
          })}
        </svg>
        <svg viewBox={`0 0 ${EW} ${EH}`} className="w-full" role="img" aria-label="Absolute error of the estimate versus number of darts, log-log">
          {[0, -1, -2, -3, -4].map((e) => (
            <g key={e}>
              <line x1={EM.l} x2={EW - EM.r} y1={ey(e)} y2={ey(e)} stroke="currentColor" className="text-line" strokeWidth={0.5} />
              <text x={EM.l - 4} y={ey(e) + 3} textAnchor="end" fontSize={9} fill="currentColor" className="text-muted">
                {e === 0 ? "1" : `1e${e}`}
              </text>
            </g>
          ))}
          {[1, 10, 100, 1000, 10000].map((n) => (
            <text key={n} x={ex(Math.log10(n))} y={EH - EM.b + 12} textAnchor="middle" fontSize={9} fill="currentColor" className="text-muted">
              {n.toLocaleString("en-US")}
            </text>
          ))}
          <text x={(EM.l + EW - EM.r) / 2} y={EH - 2} textAnchor="middle" fontSize={9} fill="currentColor" className="text-muted">
            darts N (log)
          </text>
          <polyline points={sePts} fill="none" stroke="#F0F0F0" strokeDasharray="4 3" strokeWidth={1} />
          <polyline points={errPts} fill="none" stroke="var(--accent)" strokeWidth={1.5} />
          <text x={EW - EM.r - 4} y={EM.t + 10} textAnchor="end" fontSize={9} fill="currentColor" className="text-muted">
            — |π̂ − π|   - - SE ∝ 1/√N
          </text>
        </svg>
      </div>
    </WidgetFrame>
  );
}

// ---------------------------------------------------------------------------
// Tolerance stack-up of a voltage divider
// ---------------------------------------------------------------------------

const VIN = 5;
const R1 = 10000;
const R2 = 10000;
const NS = 5000;
const BINS = 50;

function ToleranceMode({ seed, onNewSample, modeSwitch }: ModeProps) {
  const [tol1, setTol1] = useState(1);
  const [tol2, setTol2] = useState(5);
  const [dist, setDist] = useState<TolDist>("uniform");
  const [spec, setSpec] = useState(2);

  const v0 = dividerVout(VIN, R1, R2);
  const vs = useMemo(
    () => simulateDivider({ vin: VIN, r1: R1, r2: R2, tol1: tol1 / 100, tol2: tol2 / 100, dist, n: NS, seed }),
    [tol1, tol2, dist, seed],
  );
  const sd = sampleSd(vs);
  const m = mean(vs);
  const lin = dividerLinearSd(VIN, R1, R2, resistorSd(R1, tol1 / 100, dist), resistorSd(R2, tol2 / 100, dist));
  const lo = v0 * (1 - spec / 100);
  const hi = v0 * (1 + spec / 100);
  const fracOut = fractionOutside(vs, lo, hi);

  const span = v0 * 0.08;
  const X0 = v0 - span;
  const X1 = v0 + span;
  const h = useMemo(() => histogram(vs, X0, X1, BINS), [vs, X0, X1]);
  const W = 400;
  const H = 210;
  const M = { l: 14, r: 10, t: 10, b: 28 };
  const sx = scale(X0, X1, M.l, W - M.r);
  const yMax = Math.max(...h.density, normalPdf(v0, v0, lin)) * 1.1;
  const sy = scale(0, yMax, H - M.b, M.t);
  const bw = sx(X0 + h.width) - sx(X0);
  const curve = Array.from({ length: 161 }, (_, i) => {
    const x = X0 + ((X1 - X0) * i) / 160;
    return `${sx(x).toFixed(1)},${sy(normalPdf(x, v0, lin)).toFixed(1)}`;
  }).join(" ");
  const ticks = [-8, -6, -4, -2, 0, 2, 4, 6, 8].map((p) => v0 * (1 + p / 100));

  return (
    <WidgetFrame
      title="Tolerance stack-up by Monte Carlo"
      controls={
        <>
          {modeSwitch}
          <Slider label="R1 tolerance" value={tol1} min={0.5} max={10} step={0.5} onChange={setTol1} format={(v) => `±${v.toFixed(1)} %`} />
          <Slider label="R2 tolerance" value={tol2} min={0.5} max={10} step={0.5} onChange={setTol2} format={(v) => `±${v.toFixed(1)} %`} />
          <Segmented
            label="Resistor spread"
            value={dist}
            onChange={setDist}
            options={[
              { value: "uniform", label: "Uniform in ±tol" },
              { value: "normal", label: "Normal, ±tol = 3σ" },
            ]}
          />
          <Slider label="Spec window" value={spec} min={0.5} max={5} step={0.25} onChange={setSpec} format={(v) => `±${v.toFixed(2)} %`} />
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="w-28 shrink-0 text-muted">Sample</span>
            <button type="button" className={btn} onClick={onNewSample}>
              <RotateCcw className="size-3.5" /> New sample
            </button>
          </div>
        </>
      }
      caption={
        <div className="space-y-1 text-sm">
          <p>
            <Tex
              tex={`V_{out} = V_{in}\\frac{R_2}{R_1+R_2},\\quad \\sigma_V \\approx \\sqrt{\\left(\\tfrac{\\partial V}{\\partial R_1}\\sigma_{R_1}\\right)^2 + \\left(\\tfrac{\\partial V}{\\partial R_2}\\sigma_{R_2}\\right)^2} = ${(lin * 1000).toFixed(2)}\\ \\text{mV}`}
            />
          </p>
          <p className="font-mono text-xs text-ink">
            {NS.toLocaleString("en-US")} boards, Vin = {VIN} V, R1 = R2 = 10 kΩ: mean = {m.toFixed(4)} V · sample SD = {(sd * 1000).toFixed(2)} mV ·
            linearized = {(lin * 1000).toFixed(2)} mV ({(((sd - lin) / lin) * 100).toFixed(1)}%) · outside {lo.toFixed(3)}–{hi.toFixed(3)} V:{" "}
            {(fracOut * 100).toFixed(2)}%
          </p>
          <p className="text-muted">
            Each simulated board draws its two resistors at random and computes V<sub>out</sub>. The linearized formula
            predicts the spread well for small tolerances. With uniform resistors and equal tolerances the histogram is
            triangular, not bell-shaped: a normal approximation then misjudges the fraction outside the spec window.
          </p>
        </div>
      }
    >
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Histogram of simulated output voltages with the spec window and the linearized normal prediction">
        <rect x={sx(lo)} y={M.t} width={sx(hi) - sx(lo)} height={H - M.b - M.t} fill="var(--accent)" opacity={0.08} />
        {h.density.map((d, i) => {
          const x = X0 + i * h.width;
          const out = x + h.width / 2 < lo || x + h.width / 2 > hi;
          return (
            <rect
              key={i}
              x={sx(x)}
              y={sy(d)}
              width={bw}
              height={sy(0) - sy(d)}
              fill={out ? OUT : IN}
              opacity={out ? 0.9 : 0.6}
              stroke={out ? "#F0F0F0" : "none"}
              strokeWidth={0.4}
            />
          );
        })}
        <polyline points={curve} fill="none" stroke="#F0F0F0" strokeWidth={1.5} strokeDasharray="4 3" />
        {[lo, hi].map((v) => (
          <line key={v} x1={sx(v)} x2={sx(v)} y1={M.t} y2={H - M.b} stroke="var(--accent)" strokeWidth={1.5} />
        ))}
        <text x={sx(hi) + 3} y={M.t + 9} fontSize={9} fill="var(--accent)">
          spec
        </text>
        <line x1={M.l} x2={W - M.r} y1={sy(0)} y2={sy(0)} stroke="currentColor" className="text-muted" strokeWidth={0.8} />
        {ticks.map((v) => (
          <text key={v} x={sx(v)} y={H - M.b + 12} textAnchor="middle" fontSize={9} fill="currentColor" className="text-muted">
            {v.toFixed(2)}
          </text>
        ))}
        <text x={(M.l + W - M.r) / 2} y={H - 3} textAnchor="middle" fontSize={9} fill="currentColor" className="text-muted">
          Vout (V) · dashed: linearized normal · orange bars: out of spec
        </text>
      </svg>
    </WidgetFrame>
  );
}

/** Monte Carlo simulation: estimating π with darts, or a resistor-divider tolerance stack-up. */
export default function MonteCarloSim({ mode: m0 = "tolerance" }: { mode?: Mode }) {
  const [mode, setMode] = useState<Mode>(m0);
  const [seed, setSeed] = useState(1);
  const next = () => setSeed((s) => s + 1);
  const modeSwitch = (
    <Segmented
      label="Experiment"
      value={mode}
      onChange={setMode}
      options={[
        { value: "tolerance", label: "Resistor tolerance" },
        { value: "pi", label: "π from darts" },
      ]}
    />
  );
  return mode === "pi" ? (
    <PiMode key={seed} seed={seed} onNewSample={next} modeSwitch={modeSwitch} />
  ) : (
    <ToleranceMode seed={seed} onNewSample={next} modeSwitch={modeSwitch} />
  );
}
