import { useEffect, useState } from "react";
import { Pause, Play, RotateCcw } from "lucide-react";
import { Tex } from "@/components/math/Tex";
import { Slider, WidgetFrame } from "./WidgetFrame";
import { dopplerFrequency, machAngle, wavefronts } from "./waves";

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
const V_SOUND = 343; // m/s, air at 20 °C
// Picture scale: sound covers C px per (display) second, one front every PER seconds.
const C = 55;
const PER = 0.45;
const W = 360;
const H = 220;
const Y0 = 110;
const AHEAD_X = 345;
const BEHIND_X = 15;

function Listener({ x, label }: { x: number; label: string }) {
  return (
    <g>
      <circle cx={x} cy={Y0 + 40} r={6} fill="#7ED6FF" />
      <line x1={x} y1={Y0 + 46} x2={x} y2={Y0 + 62} stroke="#7ED6FF" strokeWidth={2} />
      <text x={x} y={Y0 + 76} fontSize={10} textAnchor={x > W / 2 ? "end" : "start"} fill="#7ED6FF">
        {label}
      </text>
    </g>
  );
}

/** Moving source emitting circular wavefronts: Doppler shift ahead and behind, and the Mach cone. */
export default function DopplerLab() {
  const [M, setM] = useState(0.5);
  const [f, setF] = useState(440);
  const { t, setT, playing, setPlaying } = useClock();

  const vs = M * V_SOUND;
  const fAhead = dopplerFrequency(f, V_SOUND, vs, "ahead");
  const fBehind = dopplerFrequency(f, V_SOUND, vs, "behind");
  const mach = machAngle(V_SOUND, vs);

  // Loop the picture: the source crosses at most 290 px, and each run lasts at most 10 s.
  const vsPx = M * C;
  const loop = vsPx > 0 ? Math.min(290 / vsPx, 10) : 10;
  const x0 = W / 2 - (vsPx * loop) / 2;
  const ts = t % loop;
  const sx = x0 + vsPx * ts;
  const fronts = wavefronts(ts, x0, vsPx, C, PER, 30);
  const coneLen = Math.max(0, ...fronts.map((fr) => sx - fr.cx));

  const fmtF = (x: number | null) => (x === null ? "\\text{no sound yet}" : `${x.toFixed(0)}\\ \\text{Hz}`);

  return (
    <WidgetFrame
      title="Doppler effect"
      controls={
        <>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={btn} onClick={() => setPlaying(!playing)} aria-pressed={playing}>
              {playing ? <Pause className="size-3.5" /> : <Play className="size-3.5" />} {playing ? "Pause" : "Play"}
            </button>
            <button type="button" className={btn} onClick={() => setT(0)}>
              <RotateCcw className="size-3.5" /> Restart
            </button>
          </div>
          <Slider label="Source speed vₛ/v" value={M} min={0} max={1.5} step={0.01} onChange={(x) => { setM(x); setT(0); }} format={(x) => `${x.toFixed(2)} (${(x * V_SOUND).toFixed(0)} m/s)`} />
          <Slider label="Emitted f" value={f} min={100} max={1000} step={10} onChange={setF} format={(x) => `${x} Hz`} />
        </>
      }
      caption={
        <div className="space-y-1 text-sm">
          <p>
            <Tex tex={`f'_{\\text{ahead}} = f\\frac{v}{v - v_s} = ${fmtF(fAhead)},\\quad f'_{\\text{behind}} = f\\frac{v}{v + v_s} = ${fmtF(fBehind)}\\quad (v = ${V_SOUND}\\ \\text{m/s})`} />
          </p>
          {mach !== null && (
            <p>
              <Tex tex={`\\text{Mach } ${M.toFixed(2)}:\\ \\sin\\theta = \\frac{v}{v_s} \\Rightarrow \\theta = ${((mach * 180) / Math.PI).toFixed(1)}^\\circ`} />
            </p>
          )}
          <p className="text-muted">
            Speed the source up: the fronts bunch together ahead (shorter wavelength, higher pitch) and spread out behind. At vₛ = v they pile into a wall; above it the source outruns its own sound, the fronts form a Mach cone (dashed), and the listener ahead hears nothing until the cone sweeps past as a sonic boom.
          </p>
        </div>
      }
    >
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full rounded-lg bg-[color-mix(in_oklab,var(--accent)_4%,transparent)]" role="img" aria-label={`Source moving right at ${M.toFixed(2)} times the speed of sound, emitting circular wavefronts`}>
        <g>
          {fronts.map((fr, i) => (
            <circle key={i} cx={fr.cx} cy={Y0} r={fr.r} fill="none" stroke="var(--accent)" strokeWidth={1.4} opacity={Math.max(0.15, 1 - fr.r / 400)} />
          ))}
          {mach !== null && coneLen > 0 && (
            <g stroke="#FFB36B" strokeWidth={2} strokeDasharray="6 4">
              <line x1={sx} y1={Y0} x2={sx - coneLen * Math.cos(mach)} y2={Y0 - coneLen * Math.sin(mach)} />
              <line x1={sx} y1={Y0} x2={sx - coneLen * Math.cos(mach)} y2={Y0 + coneLen * Math.sin(mach)} />
            </g>
          )}
        </g>
        <circle cx={sx} cy={Y0} r={6} fill="#F0F0F0" stroke="#111" />
        {vsPx > 0 && (
          <g stroke="#F0F0F0" fill="#F0F0F0">
            <line x1={sx + 9} y1={Y0} x2={sx + 24} y2={Y0} strokeWidth={2} />
            <polygon points={`${sx + 28},${Y0} ${sx + 22},${Y0 - 4} ${sx + 22},${Y0 + 4}`} />
          </g>
        )}
        <text x={sx} y={Y0 - 12} fontSize={10} textAnchor="middle" fill="#F0F0F0">
          source
        </text>
        <Listener x={BEHIND_X} label={`behind: ${fBehind === null ? "—" : `${fBehind.toFixed(0)} Hz`}`} />
        <Listener x={AHEAD_X} label={`ahead: ${fAhead === null ? "silence" : `${fAhead.toFixed(0)} Hz`}`} />
      </svg>
    </WidgetFrame>
  );
}
