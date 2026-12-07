import { useEffect, useState } from "react";
import { Pause, Play, RotateCcw } from "lucide-react";
import { Tex } from "@/components/math/Tex";
import { Segmented, Slider, WidgetFrame } from "./WidgetFrame";
import { G_EARTH, ROLLERS, distanceAt, finishTime, keSplit, rollAccel, type RollerShape } from "./dynamics";

function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

const fmt = (x: number, d = 2) => x.toFixed(d);
const ORDER: RollerShape[] = ["block", "sphere", "disk", "shell", "hoop"];
const COLORS: Record<RollerShape, string> = {
  block: "#C8C8C8",
  sphere: "#6BCB77",
  disk: "#6BA8FF",
  shell: "#FFB36B",
  hoop: "#FF6B6B",
};
const MASS = 1; // kg
const R_PX = 7;

/** One racer drawn at its position; rolling shapes carry a spoke that turns through angle s/r. */
function Racer({ shape, cx, cy, spin, tilt }: { shape: RollerShape; cx: number; cy: number; spin: number; tilt: number }) {
  const c = COLORS[shape];
  if (shape === "block") {
    return <rect x={-R_PX} y={-R_PX} width={2 * R_PX} height={2 * R_PX} fill={c} stroke="#111" strokeWidth={1} transform={`translate(${cx} ${cy}) rotate(${tilt})`} />;
  }
  const spoke = (
    <line x1={cx} y1={cy} x2={cx + R_PX * Math.cos(spin)} y2={cy + R_PX * Math.sin(spin)} stroke={shape === "hoop" || shape === "shell" ? c : "#111"} strokeWidth={1.5} />
  );
  if (shape === "hoop")
    return (
      <g>
        <circle cx={cx} cy={cy} r={R_PX - 1.25} fill="none" stroke={c} strokeWidth={2.5} />
        {spoke}
      </g>
    );
  if (shape === "shell")
    return (
      <g>
        <circle cx={cx} cy={cy} r={R_PX - 0.75} fill={c} fillOpacity={0.25} stroke={c} strokeWidth={1.5} />
        {spoke}
      </g>
    );
  return (
    <g>
      <circle cx={cx} cy={cy} r={R_PX} fill={c} stroke={shape === "sphere" ? "#F0F0F0" : "#111"} strokeWidth={shape === "sphere" ? 1.5 : 1} />
      {spoke}
    </g>
  );
}

/** Hoop, disk, spheres and a frictionless block race down one incline: a = g sin θ / (1 + I/mr²). */
export default function RollingRace() {
  const [deg, setDeg] = useState(20);
  const [L, setL] = useState(4);
  const [sel, setSel] = useState<RollerShape>("disk");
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

  const th = (deg * Math.PI) / 180;
  const times = Object.fromEntries(ORDER.map((s) => [s, finishTime(ROLLERS[s].k, th, L)])) as Record<RollerShape, number>;
  const slowest = Math.max(...ORDER.map((s) => times[s]));
  const tt = Math.min(t % (slowest + 1.5), slowest);

  // Incline geometry in px: top-left start, bottom-right finish, lanes stacked along the normal.
  const W = 360;
  const H = 200;
  const lanes = ORDER.length;
  const laneGap = 17;
  const scale = Math.min((W - 38 - lanes * laneGap * Math.sin(th)) / Math.cos(th), (H - 14 - 10 - lanes * laneGap - R_PX) / Math.sin(th));
  const len = scale; // px length of the incline (drawing scaled to fit; L is shown in the label)
  const x0 = 30;
  const yBase = H - 14;
  const x1 = x0 + len * Math.cos(th);
  const y0 = yBase - len * Math.sin(th);
  const ux = Math.cos(th);
  const uy = Math.sin(th); // down-slope unit vector (svg y down)
  const nx = Math.sin(th);
  const ny = -Math.cos(th); // outward normal

  const s = distanceAt(ROLLERS[sel].k, th, L, tt);
  const v = rollAccel(ROLLERS[sel].k, th) * Math.min(tt, times[sel]);
  const ke = keSplit(ROLLERS[sel].k, MASS, v);
  const keBottom = MASS * G_EARTH * L * Math.sin(th);
  const kSel = ROLLERS[sel].k;
  const btn = "inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line px-2.5 py-1 text-xs text-ink hover:border-[var(--accent)]";
  const restart = () => setT(0);

  return (
    <WidgetFrame
      title="Rolling race"
      controls={
        <>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={btn} onClick={() => setPlaying(!playing)} aria-pressed={playing}>
              {playing ? <Pause className="size-3.5" /> : <Play className="size-3.5" />} {playing ? "Pause" : "Play"}
            </button>
            <button type="button" className={btn} onClick={restart}>
              <RotateCcw className="size-3.5" /> Restart
            </button>
          </div>
          <Slider label="Angle θ" value={deg} min={5} max={60} step={1} onChange={(x) => (setDeg(x), restart())} format={(x) => `${x}°`} />
          <Slider label="Length L" value={L} min={1} max={10} step={0.5} onChange={(x) => (setL(x), restart())} format={(x) => `${fmt(x, 1)} m`} />
          <Segmented label="KE split for" value={sel} onChange={setSel} options={ORDER.map((o) => ({ value: o, label: ROLLERS[o].label.replace(" (no friction)", "") }))} />
        </>
      }
      caption={
        <p>
          Change the angle and length: the finishing order never changes, and mass and radius do not matter at all. Only I/(mr²) does, because a shape that stores more of its energy in spinning has less
          left for moving forward. The frictionless block puts everything into translation and always wins.
        </p>
      }
    >
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`Race at t = ${fmt(tt)} s down a ${deg} degree, ${L} m incline`}>
        <polygon points={`${x0},${yBase} ${x1},${yBase} ${x0},${y0}`} fill="#2a2a2a" stroke="#555" />
        <text x={x1 - 4} y={yBase - 4} fontSize={10} textAnchor="end" fill="#9a9a9a">
          θ = {deg}°
        </text>
        <line x1={x1} y1={yBase} x2={x1 + nx * lanes * laneGap} y2={yBase + ny * lanes * laneGap} stroke="#9a9a9a" strokeDasharray="3 2" />
        <text x={x1 + nx * lanes * laneGap - 2} y={yBase + ny * lanes * laneGap - 4} fontSize={9} textAnchor="end" fill="#9a9a9a">
          finish
        </text>
        {ORDER.map((shape, i) => {
          const off = i * laneGap + R_PX;
          const lx0 = x0 + nx * (i * laneGap);
          const ly0 = y0 + ny * (i * laneGap);
          const k = ROLLERS[shape].k;
          const d = distanceAt(k, th, L, tt);
          const along = (d / L) * len;
          const cx = x0 + ux * along + nx * off;
          const cy = y0 + uy * along + ny * off;
          // Rolling without slipping: angle turned = distance / radius (in drawing units).
          const spin = k > 0 ? along / R_PX : 0;
          return (
            <g key={shape}>
              {i > 0 && <line x1={lx0} y1={ly0} x2={lx0 + ux * len} y2={ly0 + uy * len} stroke="#3a3a3a" />}
              <Racer shape={shape} cx={cx} cy={cy} spin={spin} tilt={deg} />
            </g>
          );
        })}
      </svg>

      <div className="mt-2 overflow-x-auto">
        <table className="w-full min-w-[300px] text-xs">
          <thead className="text-muted">
            <tr>
              <th className="py-1 text-left font-normal">Shape</th>
              <th className="text-right font-normal">I/(mr²)</th>
              <th className="text-right font-normal">a (m/s²)</th>
              <th className="text-right font-normal">finish time</th>
            </tr>
          </thead>
          <tbody className="font-mono text-ink">
            {ORDER.map((shape) => {
              const done = tt >= times[shape];
              return (
                <tr key={shape} className={shape === sel ? "bg-[color-mix(in_oklab,var(--accent)_10%,transparent)]" : undefined}>
                  <td className="py-0.5 font-sans">
                    <span className="mr-1.5 inline-block size-2.5 rounded-full align-middle" style={{ background: COLORS[shape] }} aria-hidden />
                    {ROLLERS[shape].label}
                  </td>
                  <td className="text-right">{fmt(ROLLERS[shape].k)}</td>
                  <td className="text-right">{fmt(rollAccel(ROLLERS[shape].k, th))}</td>
                  <td className="text-right">
                    {fmt(times[shape])} s {done ? "✓" : ""}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="mt-3 space-y-1 text-xs">
        <p className="text-muted">
          {ROLLERS[sel].label} ({MASS} kg) at t = <span className="font-mono text-ink">{fmt(tt)} s</span>: s = <span className="font-mono text-ink">{fmt(s)} m</span>, v ={" "}
          <span className="font-mono text-ink">{fmt(v)} m/s</span>
        </p>
        <div className="flex h-4 overflow-hidden rounded border border-line" role="img" aria-label={`Translational ${fmt(ke.trans)} J, rotational ${fmt(ke.rot)} J of ${fmt(keBottom)} J at the bottom`}>
          <div style={{ width: `${(ke.trans / keBottom) * 100}%`, background: "var(--accent)" }} />
          <div style={{ width: `${(ke.rot / keBottom) * 100}%`, background: "repeating-linear-gradient(45deg,#6BA8FF 0 4px,#4a7bc0 4px 8px)" }} />
        </div>
        <p className="text-muted">
          Translational ½mv² = <span className="font-mono text-ink">{fmt(ke.trans)} J</span> (solid) · rotational ½Iω² = <span className="font-mono text-ink">{fmt(ke.rot)} J</span> (striped) · at the
          bottom both add to mgL sin θ = <span className="font-mono text-ink">{fmt(keBottom)} J</span>, rotational share {fmt((100 * kSel) / (1 + kSel), 0)}%
        </p>
        <p className="overflow-x-auto">
          <Tex tex={`a = \\frac{g\\sin\\theta}{1 + I/(mr^2)} = \\frac{${fmt(G_EARTH)}\\sin ${deg}^\\circ}{1 + ${ROLLERS[sel].kTex}},\\quad t = \\sqrt{2L/a}`} />
        </p>
      </div>
    </WidgetFrame>
  );
}
