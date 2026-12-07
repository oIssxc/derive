import { useEffect, useMemo, useState } from "react";
import { Coordinates, Line, Mafs, Plot, Point, Polyline } from "mafs";
import { Pause, Play, RotateCcw } from "lucide-react";
import { Tex } from "@/components/math/Tex";
import { Slider, WidgetFrame } from "./WidgetFrame";
import { G, numericalPeriod, pendulumPeriod, simulatePendulum, smallAnglePeriod } from "./waves";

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

const btn = "inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line px-2.5 py-1 text-xs text-ink hover:border-[var(--accent)]";
const deg = (r: number) => (r * 180) / Math.PI;

/** Linear interpolation into RK4 samples [t, θ, ω] with uniform spacing. */
function sampleAt(traj: [number, number, number][], t: number): number {
  const n = traj.length - 1;
  const T = traj[n]?.[0] ?? 1;
  const u = Math.max(0, Math.min(n, (t / T) * n));
  const i = Math.min(n - 1, Math.floor(u));
  const a = traj[i]?.[1] ?? 0;
  const b = traj[i + 1]?.[1] ?? a;
  return a + (b - a) * (u - i);
}

function Bob({ cx, cy, r, theta, color, label, dashed }: { cx: number; cy: number; r: number; theta: number; color: string; label: string; dashed?: boolean }) {
  const x = cx + r * Math.sin(theta);
  const y = cy + r * Math.cos(theta);
  return (
    <g>
      <line x1={cx} y1={cy} x2={x} y2={y} stroke="#c8c8c8" strokeWidth={1.5} strokeDasharray={dashed ? "4 3" : undefined} />
      <circle cx={cx} cy={cy} r={3} fill="#c8c8c8" />
      <circle cx={x} cy={y} r={9} fill={dashed ? "none" : color} stroke={color} strokeWidth={2.5} strokeDasharray={dashed ? "3 2" : undefined} />
      <text x={cx} y={196} fontSize={11} textAnchor="middle" fill="#bdbdbd">
        {label}
      </text>
    </g>
  );
}

/** Simple pendulum: exact (RK4) swing vs the small-angle approximation, with the elliptic-integral period. */
export default function PendulumLab() {
  const [L, setL] = useState(1);
  const [th0Deg, setTh0Deg] = useState(60);
  const { t, setT, playing, setPlaying } = useClock();

  const th0 = (th0Deg * Math.PI) / 180;
  const T = pendulumPeriod(L, th0);
  const T0 = smallAnglePeriod(L);
  const pct = ((T - T0) / T0) * 100;
  const Tnum = useMemo(() => numericalPeriod(L, th0, G, 1e-3), [L, th0]);
  const w0 = Math.sqrt(G / L);

  const WINDOW = 2 * Math.max(T, T0) * 1.05;
  // One exact period of RK4 samples (the motion is periodic, so the animation loops over it).
  const period = useMemo(() => simulatePendulum(L, th0, T, 600), [L, th0, T]);
  const plotPts = useMemo(() => simulatePendulum(L, th0, WINDOW, 800).map(([s, th]) => [s, deg(th)] as [number, number]), [L, th0, WINDOW]);

  const thTrue = sampleAt(period, t % T);
  const thSmall = th0 * Math.cos(w0 * t);
  const tw = t % WINDOW;

  const rpx = 30 + 50 * (L / 3);
  const ymax = Math.max(15, th0Deg * 1.1);

  return (
    <WidgetFrame
      title="Pendulum: exact vs small-angle"
      controls={
        <>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={btn} onClick={() => setPlaying(!playing)} aria-pressed={playing}>
              {playing ? <Pause className="size-3.5" /> : <Play className="size-3.5" />} {playing ? "Pause" : "Play"}
            </button>
            <button type="button" className={btn} onClick={() => setT(0)}>
              <RotateCcw className="size-3.5" /> Release again
            </button>
          </div>
          <Slider label="Length L" value={L} min={0.25} max={3} step={0.05} onChange={(v) => { setL(v); setT(0); }} format={(v) => `${v.toFixed(2)} m`} />
          <Slider label="Release angle θ₀" value={th0Deg} min={1} max={170} step={1} onChange={(v) => { setTh0Deg(v); setT(0); }} format={(v) => `${v}°`} />
        </>
      }
      caption={
        <div className="space-y-1 text-sm">
          <p>
            <Tex tex={`T_{\\text{exact}} = 4\\sqrt{L/g}\\,K\\!\\left(\\sin\\tfrac{\\theta_0}{2}\\right) = ${T.toFixed(3)}\\ \\text{s}\\ \\ (\\text{RK4: } ${Tnum.toFixed(3)}\\ \\text{s}),\\quad T_0 = 2\\pi\\sqrt{L/g} = ${T0.toFixed(3)}\\ \\text{s},\\quad \\text{difference} = ${pct.toFixed(pct < 1 ? 2 : 1)}\\%`} />
          </p>
          <p className="text-muted">
            Raise the release angle: below about 15° the two pendulums stay in step (under 0.5 % apart), but at large angles the real one (solid) falls behind because sin θ &lt; θ gives a weaker restoring force. Changing L rescales both periods by √L and leaves the percent difference unchanged.
          </p>
        </div>
      }
    >
      <svg viewBox="0 0 360 200" className="w-full" role="img" aria-label={`Exact pendulum at ${deg(thTrue).toFixed(0)} degrees, small-angle model at ${deg(thSmall).toFixed(0)} degrees`}>
        <line x1={20} y1={95} x2={340} y2={95} stroke="#333" strokeDasharray="2 4" />
        <Bob cx={95} cy={95} r={rpx} theta={thTrue} color="var(--accent)" label="exact (RK4)" />
        <Bob cx={265} cy={95} r={rpx} theta={thSmall} color="#9A9A9A" label="small-angle" dashed />
      </svg>
      <p className="mb-1 mt-2 text-xs text-muted">θ(t) in degrees: solid = exact (RK4), dashed = θ₀ cos(√(g/L) t)</p>
      <Mafs height={190} viewBox={{ x: [0, WINDOW], y: [-ymax, ymax], padding: 0 }} preserveAspectRatio={false} pan={false}>
        <Coordinates.Cartesian subdivisions={false} xAxis={{ lines: WINDOW > 8 ? 2 : 1, labels: (v) => `${v}s` }} yAxis={{ lines: ymax > 90 ? 45 : ymax > 40 ? 20 : 5, labels: (v) => `${v}°` }} />
        <Plot.OfX y={(s) => th0Deg * Math.cos(w0 * s)} color="#9A9A9A" style="dashed" weight={2} />
        <Polyline points={plotPts} color="var(--accent)" weight={2.5} />
        <Line.Segment point1={[tw, -ymax]} point2={[tw, ymax]} color="#F0F0F0" opacity={0.3} />
        <Point x={tw} y={deg(sampleAt(period, tw % T))} color="#F0F0F0" />
      </Mafs>
    </WidgetFrame>
  );
}
