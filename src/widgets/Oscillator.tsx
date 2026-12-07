import { useEffect, useMemo, useState } from "react";
import { Coordinates, Line, Mafs, Plot, Point, Polyline } from "mafs";
import { Pause, Play, RotateCcw } from "lucide-react";
import { Tex } from "@/components/math/Tex";
import { Segmented, Slider, WidgetFrame } from "./WidgetFrame";
import {
  dampingRegime,
  decayRate,
  drivenAmplitude,
  drivenPhase,
  freeResponse,
  naturalOmega,
  resonanceOmega,
  simulateSpring,
  springPeriod,
  type SpringParams,
} from "./waves";

type Mode = "free" | "damped" | "driven";

const WINDOW = 20; // seconds of x(t) shown
const XMAX = 1.6; // plot range for x (m)

function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

/** Elapsed-seconds clock driven by requestAnimationFrame; starts paused under reduced motion. */
function useClock() {
  const [playing, setPlaying] = useState(() => !prefersReducedMotion());
  const [t, setT] = useState(0);
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      setT((x) => x + dt);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing]);
  return { t, setT, playing, setPlaying };
}

function PlayControls({ playing, setPlaying, reset }: { playing: boolean; setPlaying: (p: boolean) => void; reset: () => void }) {
  const btn = "inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line px-2.5 py-1 text-xs text-ink hover:border-[var(--accent)]";
  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" className={btn} onClick={() => setPlaying(!playing)} aria-pressed={playing}>
        {playing ? <Pause className="size-3.5" /> : <Play className="size-3.5" />} {playing ? "Pause" : "Play"}
      </button>
      <button type="button" className={btn} onClick={reset}>
        <RotateCcw className="size-3.5" /> Restart
      </button>
    </div>
  );
}

/** Wall, zigzag spring, dashpot hint and block at displacement x (m). */
function SpringScene({ x, damped, drive }: { x: number; damped: boolean; drive: number | null }) {
  const W = 360;
  const eq = 200; // equilibrium centre of the block (px)
  const s = 70; // px per metre
  const bx = eq + x * s;
  const left = 14;
  const end = bx - 22;
  const coils = 12;
  const pts: string[] = [`${left},40`, `${left + 10},40`];
  for (let i = 0; i < coils; i++) {
    const px = left + 10 + ((end - left - 20) * (i + 0.5)) / coils;
    pts.push(`${px},${i % 2 ? 50 : 30}`);
  }
  pts.push(`${end - 10},40`, `${end},40`);
  return (
    <svg viewBox={`0 0 ${W} 80`} className="w-full" role="img" aria-label={`Block on a spring, displacement ${x.toFixed(2)} m`}>
      <rect x={0} y={8} width={left} height={64} fill="#3a3a3a" />
      <line x1={0} y1={72} x2={W} y2={72} stroke="#555" strokeWidth={2} />
      <line x1={eq} y1={4} x2={eq} y2={76} stroke="#777" strokeDasharray="3 3" />
      <text x={eq + 3} y={12} fontSize={9} fill="#9a9a9a">
        x = 0
      </text>
      <polyline points={pts.join(" ")} fill="none" stroke="#c8c8c8" strokeWidth={2} />
      {damped && <rect x={left} y={60} width={Math.max(0, end - left)} height={4} fill="#6b6b6b" opacity={0.7} />}
      <rect x={bx - 22} y={20} width={44} height={44} rx={5} fill="var(--accent)" stroke="#f0f0f0" strokeWidth={1.5} />
      <text x={bx} y={47} fontSize={12} textAnchor="middle" fill="#111" fontWeight={600}>
        m
      </text>
      {drive !== null && Math.abs(drive) > 0.02 && (
        <g stroke="#FFB36B" fill="#FFB36B">
          <line x1={bx} y1={14} x2={bx + drive * 40} y2={14} strokeWidth={2.5} />
          <polygon points={`${bx + drive * 40},14 ${bx + drive * 40 - Math.sign(drive) * 6},10 ${bx + drive * 40 - Math.sign(drive) * 6},18`} />
        </g>
      )}
    </svg>
  );
}

const fmt = (x: number, d = 2) => x.toFixed(d);

/** Mass on a spring: free, damped and driven motion with x(t) and the resonance curve. */
export default function Oscillator({ mode: mode0 = "free" }: { mode?: Mode }) {
  const [mode, setMode] = useState<Mode>(mode0);
  const [m, setM] = useState(1);
  const [k, setK] = useState(4);
  const [b, setB] = useState(0.5);
  const [A0, setA0] = useState(1);
  const [phiDeg, setPhiDeg] = useState(0);
  const [F0, setF0] = useState(1);
  const [wd, setWd] = useState(1.5);
  const { t, setT, playing, setPlaying } = useClock();

  const bEff = mode === "free" ? 0 : b;
  const w0 = naturalOmega(m, k);
  const T0 = springPeriod(m, k);
  const phi = (phiDeg * Math.PI) / 180;
  const p: SpringParams = { m, k, b: bEff, F0: mode === "driven" ? F0 : 0, wd };

  // Free / damped closed forms.
  const x0 = mode === "free" ? A0 * Math.cos(phi) : A0;
  const v0 = mode === "free" ? -A0 * w0 * Math.sin(phi) : 0;
  const xFree = useMemo(() => freeResponse(m, k, bEff, x0, v0), [m, k, bEff, x0, v0]);

  // Driven: full RK4 solution from rest (transient + steady state).
  const drivenPts = useMemo(() => {
    if (mode !== "driven") return [] as [number, number][];
    return simulateSpring({ m, k, b, F0, wd }, 0, 0, WINDOW, 2000).map(([tt, xx]) => [tt, xx] as [number, number]);
  }, [mode, m, k, b, F0, wd]);
  const Ass = drivenAmplitude(p);
  const delta = drivenPhase(p);
  const wr = resonanceOmega(m, k, b);
  const Apeak = drivenAmplitude(p, wr || 1e-6);

  const tt = t % WINDOW;
  const xNow =
    mode === "driven"
      ? (drivenPts[Math.min(drivenPts.length - 1, Math.round((tt / WINDOW) * (drivenPts.length - 1)))]?.[1] ?? 0)
      : xFree(tt);
  const regime = dampingRegime(m, k, bEff);
  const gamma = decayRate(m, bEff);
  const regimeLabel: Record<typeof regime, string> = {
    undamped: "undamped",
    underdamped: "underdamped (b² < 4mk): oscillates inside a decaying envelope",
    critical: "critically damped (b² = 4mk): fastest return with no overshoot",
    overdamped: "overdamped (b² > 4mk): creeps back without oscillating",
  };
  const xScale = mode === "driven" ? Math.max(0.2, Math.max(...drivenPts.map(([, x]) => Math.abs(x)), 0.1) * 1.15) : XMAX;
  const sceneX = Math.max(-2.4, Math.min(2.4, (xNow / xScale) * 1.4));

  return (
    <WidgetFrame
      title="Mass on a spring"
      controls={
        <>
          <Segmented
            label="Mode"
            value={mode}
            onChange={(v) => {
              setMode(v);
              setT(0);
            }}
            options={[
              { value: "free", label: "Free" },
              { value: "damped", label: "Damped" },
              { value: "driven", label: "Driven" },
            ]}
          />
          <PlayControls playing={playing} setPlaying={setPlaying} reset={() => setT(0)} />
          <Slider label="Mass m" value={m} min={0.2} max={4} step={0.1} onChange={setM} format={(v) => `${fmt(v, 1)} kg`} />
          <Slider label="Spring k" value={k} min={0.5} max={20} step={0.5} onChange={setK} format={(v) => `${fmt(v, 1)} N/m`} />
          {mode !== "driven" && <Slider label={mode === "free" ? "Amplitude A" : "Start x₀"} value={A0} min={0.2} max={1.4} step={0.05} onChange={setA0} format={(v) => `${fmt(v)} m`} />}
          {mode === "free" && <Slider label="Phase φ" value={phiDeg} min={-180} max={180} step={5} onChange={setPhiDeg} format={(v) => `${v}°`} />}
          {mode !== "free" && <Slider label="Damping b" value={b} min={0} max={10} step={0.05} onChange={setB} format={(v) => `${fmt(v)} kg/s`} />}
          {mode === "driven" && (
            <>
              <Slider label="Drive F₀" value={F0} min={0} max={3} step={0.1} onChange={setF0} format={(v) => `${fmt(v, 1)} N`} />
              <Slider label="Drive ω_d" value={wd} min={0.1} max={8} step={0.05} onChange={setWd} format={(v) => `${fmt(v)} rad/s`} />
            </>
          )}
        </>
      }
      caption={
        <div className="space-y-1 text-sm">
          {mode === "free" && (
            <p>
              <Tex tex={`x = ${fmt(A0)}\\cos(${fmt(w0)}\\,t ${phi < 0 ? "-" : "+"} ${fmt(Math.abs(phi))}),\\quad \\omega_0 = \\sqrt{k/m} = ${fmt(w0)}\\ \\text{rad/s},\\quad T = 2\\pi\\sqrt{m/k} = ${fmt(T0)}\\ \\text{s}`} />
            </p>
          )}
          {mode === "damped" && (
            <p>
              <Tex tex={`b^2 = ${fmt(b * b)}\\ \\text{vs}\\ 4mk = ${fmt(4 * m * k)},\\quad \\text{envelope } ${fmt(A0)}\\,e^{-${fmt(gamma, 3)}t}`} />{" "}
              <span className="font-semibold text-ink">{regimeLabel[regime]}</span>
            </p>
          )}
          {mode === "driven" && (
            <p>
              <Tex
                tex={`A(\\omega_d) = \\frac{F_0/m}{\\sqrt{(\\omega_0^2-\\omega_d^2)^2 + (b\\omega_d/m)^2}} = ${fmt(Ass, 3)}\\ \\text{m},\\quad \\delta = ${fmt((delta * 180) / Math.PI, 0)}^\\circ,\\quad \\omega_0 = ${fmt(w0)},\\ \\omega_{\\text{peak}} = ${wr > 0 ? fmt(wr) : "\\text{none}"}\\ \\text{rad/s}`}
              />
            </p>
          )}
          <p className="text-muted">
            {mode === "free" && "Change m and k: a heavier mass or softer spring gives a longer period, but the amplitude never affects it. φ only shifts where the motion starts."}
            {mode === "damped" && "Raise b until the oscillations just disappear at b² = 4mk (critical damping); past it the block returns more slowly. The dashed curves are the exponential envelope ±x₀e^{−bt/2m}."}
            {mode === "driven" &&
              "Sweep ω_d through ω₀: the steady amplitude peaks (the orange dot rides the resonance curve) and the phase lag passes 90°. Small b gives a tall, sharp peak; the early wobble in x(t) is the transient dying out. The same equation describes a series RLC circuit driven by an AC source, with m ↔ L, b ↔ R, k ↔ 1/C and x ↔ charge."}
          </p>
        </div>
      }
    >
      <SpringScene x={sceneX} damped={mode !== "free" && b > 0} drive={mode === "driven" && F0 > 0 ? Math.cos(wd * tt) : null} />
      <p className="mb-1 mt-2 text-xs text-muted">x(t) in metres over {WINDOW} s{mode === "driven" ? ", starting from rest" : ""}</p>
      <Mafs height={200} viewBox={{ x: [0, WINDOW], y: [-xScale, xScale], padding: 0 }} preserveAspectRatio={false} pan={false}>
        <Coordinates.Cartesian subdivisions={false} xAxis={{ lines: 5, labels: (v) => `${v}s` }} yAxis={{ lines: xScale > 1 ? 0.5 : xScale / 2, labels: (v) => fmt(v, 1) }} />
        {mode === "damped" && regime === "underdamped" && (
          <>
            <Plot.OfX y={(s) => Math.hypot(x0, (v0 + gamma * x0) / Math.sqrt(w0 * w0 - gamma * gamma)) * Math.exp(-gamma * s)} color="#9A9A9A" style="dashed" weight={1.5} />
            <Plot.OfX y={(s) => -Math.hypot(x0, (v0 + gamma * x0) / Math.sqrt(w0 * w0 - gamma * gamma)) * Math.exp(-gamma * s)} color="#9A9A9A" style="dashed" weight={1.5} />
          </>
        )}
        {mode === "driven" ? (
          <>
            <Plot.OfX y={(s) => Ass * Math.cos(wd * s - delta)} color="#9A9A9A" style="dashed" weight={1.5} />
            <Polyline points={drivenPts} color="var(--accent)" weight={2.5} />
          </>
        ) : (
          <Plot.OfX y={xFree} color="var(--accent)" weight={2.5} />
        )}
        <Line.Segment point1={[tt, -xScale]} point2={[tt, xScale]} color="#F0F0F0" opacity={0.3} />
        <Point x={tt} y={xNow} color="#F0F0F0" />
      </Mafs>
      {mode === "driven" && (
        <>
          <p className="mb-1 mt-3 text-xs text-muted">Resonance curve: steady-state amplitude A (m) vs drive frequency ω_d (rad/s); dashed line at ω₀</p>
          <Mafs height={180} viewBox={{ x: [0, 8], y: [0, Math.max(Apeak, Ass) * 1.15 || 1], padding: 0 }} preserveAspectRatio={false} pan={false}>
            <Coordinates.Cartesian subdivisions={false} xAxis={{ lines: 1 }} yAxis={{ lines: niceStep(Math.max(Apeak, Ass) * 1.15), labels: (v) => fmt(v, 2) }} />
            <Line.Segment point1={[w0, 0]} point2={[w0, Math.max(Apeak, Ass) * 1.15]} color="#9A9A9A" style="dashed" />
            <Plot.OfX y={(s) => drivenAmplitude(p, Math.max(1e-6, s))} domain={[0, 8]} color="var(--accent)" weight={2.5} />
            <Point x={wd} y={Ass} color="#FFB36B" />
          </Mafs>
        </>
      )}
    </WidgetFrame>
  );
}

function niceStep(range: number): number {
  if (!(range > 0)) return 1;
  const raw = range / 4;
  const p = 10 ** Math.floor(Math.log10(raw));
  const r = raw / p;
  return (r < 1.5 ? 1 : r < 3.5 ? 2 : r < 7.5 ? 5 : 10) * p;
}
