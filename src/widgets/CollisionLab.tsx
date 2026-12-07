import { useEffect, useState } from "react";
import { Pause, Play, RotateCcw } from "lucide-react";
import { Tex } from "@/components/math/Tex";
import { Slider, WidgetFrame } from "./WidgetFrame";
import { cartPositions, collide, collisionTime, type CollisionSetup } from "./dynamics";

function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

const fmt = (x: number, d = 2) => (Math.abs(x) < 0.5 * 10 ** -d ? (0).toFixed(d) : x.toFixed(d));
const signed = (x: number, d = 2) => (x >= 0 ? `+${fmt(x, d)}` : fmt(x, d));

const TRACK: [number, number] = [-1, 11]; // metres shown
const W = 360;
const sx = (x: number) => ((x - TRACK[0]) / (TRACK[1] - TRACK[0])) * W;
const AFTER = 2.5; // seconds shown after the collision

function Cart({ x, m, label, color, v }: { x: number; m: number; label: string; color: string; v: number }) {
  const w = sx(1) - sx(0);
  const h = 18 + 6 * m;
  const left = sx(x) - w / 2;
  const top = 62 - h;
  return (
    <g>
      <rect x={left} y={top} width={w} height={h} rx={4} fill={color} stroke="#f0f0f0" strokeWidth={1.2} />
      <circle cx={left + 7} cy={65} r={4} fill="#bbb" />
      <circle cx={left + w - 7} cy={65} r={4} fill="#bbb" />
      <text x={sx(x)} y={top + h / 2 + 4} fontSize={11} textAnchor="middle" fill="#111" fontWeight={600}>
        {label}
      </text>
      {Math.abs(v) > 0.01 && (
        <g stroke={color} fill={color}>
          <line x1={sx(x)} y1={top - 8} x2={sx(x) + v * 12} y2={top - 8} strokeWidth={2} />
          <polygon points={`${sx(x) + v * 12},${top - 8} ${sx(x) + v * 12 - Math.sign(v) * 5},${top - 11} ${sx(x) + v * 12 - Math.sign(v) * 5},${top - 5}`} />
        </g>
      )}
    </g>
  );
}

/** Before / after bars for one quantity; an optional dashed outline marks what was lost. */
function BarPair({ title, unit, before, after, lostLabel }: { title: string; unit: string; before: number; after: number; lostLabel?: string }) {
  const max = Math.max(Math.abs(before), Math.abs(after), 1e-9);
  const pct = (v: number) => `${(Math.abs(v) / max) * 100}%`;
  return (
    <div className="space-y-1 text-xs">
      <p className="text-muted">{title}</p>
      {(
        [
          ["Before", before],
          ["After", after],
        ] as const
      ).map(([lab, v]) => (
        <div key={lab} className="flex items-center gap-2">
          <span className="w-12 shrink-0 text-muted">{lab}</span>
          <div className="relative h-3 flex-1 rounded bg-[color-mix(in_oklab,var(--accent)_8%,transparent)]">
            {lab === "After" && lostLabel && <div className="absolute inset-y-0 left-0 rounded border border-dashed border-[#FF6B6B]" style={{ width: pct(before) }} />}
            <div className="absolute inset-y-0 left-0 rounded" style={{ width: pct(v), background: v < 0 ? "#6BA8FF" : "var(--accent)" }} />
          </div>
          <span className="w-24 text-right font-mono text-ink">
            {fmt(v)} {unit}
          </span>
        </div>
      ))}
      {lostLabel && <p className="text-muted">{lostLabel}</p>}
    </div>
  );
}

/** Two carts on a track: momentum is conserved for every e, kinetic energy only when e = 1. */
export default function CollisionLab() {
  const [m1, setM1] = useState(2);
  const [m2, setM2] = useState(1);
  const [u1, setU1] = useState(2);
  const [u2, setU2] = useState(-1);
  const [e, setE] = useState(1);
  const [playing, setPlaying] = useState(() => !prefersReducedMotion());
  const [t, setT] = useState(0);

  const s: CollisionSetup = { m1, m2, u1, u2, e, x1: 2, x2: 8, width: 1 };
  const tc = collisionTime(s);
  const tEnd = (tc ?? 3) + AFTER;
  // If the carts never meet, nothing happens: "after" equals "before" (e = 1 leaves the velocities unchanged when u1 = u2).
  const r = tc === null ? { ...collide(m1, m2, u1, u2, 1), v1: u1, v2: u2, keAfter: collide(m1, m2, u1, u2, 1).keBefore, keLost: 0 } : collide(m1, m2, u1, u2, e);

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

  // Loop: hold briefly at the end, then start over.
  const tt = t % (tEnd + 1);
  const tShow = Math.min(tt, tEnd);
  const pos = cartPositions(s, tShow);
  const after = pos.collided;
  const v1 = after ? r.v1 : u1;
  const v2 = after ? r.v2 : u2;
  const changeSetup = (f: (v: number) => void) => (v: number) => {
    f(v);
    setT(0);
  };
  const btn = "inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line px-2.5 py-1 text-xs text-ink hover:border-[var(--accent)]";
  const kind = tc === null ? "no collision" : e === 1 ? "elastic" : e === 0 ? "perfectly inelastic (carts stick)" : "partially inelastic";

  return (
    <WidgetFrame
      title="Collision lab"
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
          <Slider label="Mass m₁ (A)" value={m1} min={0.5} max={5} step={0.5} onChange={changeSetup(setM1)} format={(v) => `${fmt(v, 1)} kg`} />
          <Slider label="Mass m₂ (B)" value={m2} min={0.5} max={5} step={0.5} onChange={changeSetup(setM2)} format={(v) => `${fmt(v, 1)} kg`} />
          <Slider label="Velocity u₁" value={u1} min={-3} max={3} step={0.1} onChange={changeSetup(setU1)} format={(v) => `${signed(v, 1)} m/s`} />
          <Slider label="Velocity u₂" value={u2} min={-3} max={3} step={0.1} onChange={changeSetup(setU2)} format={(v) => `${signed(v, 1)} m/s`} />
          <Slider label="Restitution e" value={e} min={0} max={1} step={0.05} onChange={changeSetup(setE)} format={(v) => fmt(v)} />
        </>
      }
      caption={
        <p>
          Slide e from 1 (elastic) to 0 (the carts stick). Notice the total-momentum bars never change, while the KE lost grows as e drops, and the CM marker glides at the same velocity before and after
          the hit. Try equal masses with e = 1: the carts swap velocities.
        </p>
      }
    >
      <svg viewBox={`0 0 ${W} 96`} className="w-full" role="img" aria-label={`Cart A at ${fmt(pos.x1)} m moving ${fmt(v1)} m/s, cart B at ${fmt(pos.x2)} m moving ${fmt(v2)} m/s, ${after ? "after" : "before"} the collision`}>
        <line x1={0} y1={70} x2={W} y2={70} stroke="#555" strokeWidth={2} />
        {Array.from({ length: 13 }, (_, i) => i - 1).map((m) => (
          <g key={m}>
            <line x1={sx(m)} x2={sx(m)} y1={70} y2={74} stroke="#555" />
            {m % 2 === 0 && (
              <text x={sx(m)} y={86} fontSize={8} textAnchor="middle" fill="#888">
                {m} m
              </text>
            )}
          </g>
        ))}
        <Cart x={pos.x1} m={m1} label="A" color="var(--accent)" v={v1} />
        <Cart x={pos.x2} m={m2} label="B" color="#6BA8FF" v={v2} />
        <g fill="#F0F0F0">
          <polygon points={`${sx(pos.xcm)},70 ${sx(pos.xcm) - 5},79 ${sx(pos.xcm) + 5},79`} />
          <text x={sx(pos.xcm)} y={94} fontSize={8} textAnchor="middle" fill="#F0F0F0">
            CM
          </text>
        </g>
        <text x={4} y={10} fontSize={9} fill="#9a9a9a">
          {tc === null ? "The carts never meet (B is not being caught)." : after ? `After the collision (t = ${fmt(tShow, 1)} s)` : `Before the collision (t = ${fmt(tShow, 1)} s)`}
        </text>
      </svg>

      <div className="mt-3 grid gap-4 sm:grid-cols-2">
        <BarPair title="Total momentum p = m₁v₁ + m₂v₂ (conserved)" unit="kg·m/s" before={r.pBefore} after={r.pAfter} />
        <BarPair
          title="Total kinetic energy"
          unit="J"
          before={r.keBefore}
          after={r.keAfter}
          lostLabel={`Lost: ${fmt(r.keLost)} J (${r.keBefore > 0 ? fmt((100 * r.keLost) / r.keBefore, 0) : "0"}%), dashed outline = KE before`}
        />
      </div>

      <div className="mt-3 space-y-1 text-xs text-muted">
        <p>
          After ({kind}): v₁′ = <span className="font-mono text-ink">{signed(r.v1)} m/s</span>, v₂′ = <span className="font-mono text-ink">{signed(r.v2)} m/s</span> · center-of-mass velocity v<sub>cm</sub> ={" "}
          <span className="font-mono text-ink">{signed(r.vcm)} m/s</span> (same before and after)
        </p>
        <p className="overflow-x-auto">
          <Tex tex={`m_1u_1 + m_2u_2 = m_1v_1' + m_2v_2',\\quad v_2' - v_1' = -e\\,(u_2 - u_1),\\quad v_{\\text{cm}} = \\frac{m_1u_1+m_2u_2}{m_1+m_2}`} />
        </p>
      </div>
    </WidgetFrame>
  );
}
