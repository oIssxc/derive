import { useEffect, useMemo, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { Tex } from "@/components/math/Tex";
import { Slider, WidgetFrame } from "./WidgetFrame";
import { G, venturi } from "./waves";

function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

const btn = "inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line px-2.5 py-1 text-xs text-ink hover:border-[var(--accent)]";
const W = 360;
const H = 230;
const YC = 180; // pipe centreline (px)
const R1 = 30; // half-height of the wide section (px)
const TUBE1 = 60; // manometer x positions
const TUBE2 = 180;
const PX_PER_MPS = 18; // particle speed in the picture per m/s of real speed
const N_PARTICLES = 36;

/** Half-height (px) of the pipe at x: wide, converging, throat, diverging, wide. Area ∝ (half-height)². */
function halfHeight(x: number, r2: number): number {
  const seg = (a: number, b: number, ra: number, rb: number) => ra + ((rb - ra) * (x - a)) / (b - a);
  if (x < 105) return R1;
  if (x < 155) return seg(105, 155, R1, r2);
  if (x < 205) return r2;
  if (x < 285) return seg(205, 285, r2, R1);
  return R1;
}

interface Particle {
  x: number;
  /** Position across the pipe as a fraction of the local half-height, in (−1, 1). */
  s: number;
}

function initialParticles(): Particle[] {
  return Array.from({ length: N_PARTICLES }, (_, i) => ({ x: (i * W) / N_PARTICLES, s: (((i * 7) % 11) / 11) * 1.6 - 0.8 }));
}

/** Horizontal Venturi tube: continuity, Bernoulli pressure drop and two manometer columns. */
export default function VenturiTube() {
  const [Q, setQ] = useState(2); // L/s
  const [A1, setA1] = useState(40); // cm²
  const [A2, setA2] = useState(15); // cm²
  const [rho, setRho] = useState(1000); // kg/m³
  const [playing, setPlaying] = useState(() => !prefersReducedMotion());
  const [particles, setParticles] = useState<Particle[]>(initialParticles);

  const a2 = Math.min(A2, A1);
  const res = venturi(Q / 1000, A1 / 1e4, a2 / 1e4, rho);
  const r2 = R1 * Math.sqrt(a2 / A1);

  // Local speed from continuity: v(x) = Q / A(x) = v1 · (R1 / r(x))².
  const speedRef = useRef<(x: number) => number>(() => 0);
  speedRef.current = (x: number) => res.v1 * PX_PER_MPS * (R1 / halfHeight(x, r2)) ** 2;

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const u = speedRef.current;
      setParticles((ps) =>
        ps.map((p) => {
          // Two half-steps so particles do not skip the throat at high speed.
          let x = p.x + (u(p.x) * dt) / 2;
          x += (u(x) * dt) / 2;
          return { ...p, x: x % W };
        }),
      );
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  // Manometer: P2 column at a fixed reference level, P1 column Δh higher (scale shrinks for big drops).
  const level2 = YC - R1 - 30;
  const room = level2 - 14;
  const pxPerM = Math.min(250, room / Math.max(res.dh, 1e-9));
  const level1 = level2 - res.dh * pxPerM;

  const pipeTop = useMemo(() => {
    const pts: string[] = [];
    for (let x = 0; x <= W; x += 5) pts.push(`${x},${YC - halfHeight(x, r2)}`);
    return pts;
  }, [r2]);
  const pipeBottom = pipeTop.map((p) => {
    const [x, y] = p.split(",").map(Number) as [number, number];
    return `${x},${2 * YC - y}`;
  });

  const tube = (x: number, level: number, label: string) => {
    const top = YC - halfHeight(x, r2);
    return (
      <g>
        <rect x={x - 6} y={8} width={12} height={top - 8} fill="none" stroke="#9a9a9a" strokeWidth={1.5} />
        <rect x={x - 5} y={level} width={10} height={top - level} fill="#4FA3D9" opacity={0.85} />
        <text x={x + 10} y={18} fontSize={11} fill="#c8c8c8">
          {label}
        </text>
      </g>
    );
  };

  return (
    <WidgetFrame
      title="Venturi tube"
      controls={
        <>
          <button type="button" className={btn} onClick={() => setPlaying(!playing)} aria-pressed={playing}>
            {playing ? <Pause className="size-3.5" /> : <Play className="size-3.5" />} {playing ? "Pause flow" : "Play flow"}
          </button>
          <Slider label="Flow rate Q" value={Q} min={0.2} max={5} step={0.1} onChange={setQ} format={(x) => `${x.toFixed(1)} L/s`} />
          <Slider label="Wide area A₁" value={A1} min={20} max={60} step={1} onChange={(x) => { setA1(x); if (A2 > x) setA2(x); }} format={(x) => `${x} cm²`} />
          <Slider label="Throat area A₂" value={a2} min={5} max={A1} step={1} onChange={setA2} format={(x) => `${x} cm²`} />
          <Slider label="Density ρ" value={rho} min={600} max={1600} step={10} onChange={setRho} format={(x) => `${x} kg/m³`} />
        </>
      }
      caption={
        <div className="space-y-1 text-sm">
          <p>
            <Tex tex={`v_1 = \\tfrac{Q}{A_1} = ${res.v1.toFixed(2)}\\ \\text{m/s},\\quad v_2 = \\tfrac{Q}{A_2} = ${res.v2.toFixed(2)}\\ \\text{m/s},\\quad P_1 - P_2 = \\tfrac12\\rho(v_2^2 - v_1^2) = ${(res.dP / 1000).toFixed(2)}\\ \\text{kPa},\\quad \\Delta h = \\tfrac{P_1 - P_2}{\\rho g} = ${res.dh < 1 ? `${(res.dh * 100).toFixed(1)}\\ \\text{cm}` : `${res.dh.toFixed(2)}\\ \\text{m}`}`} />
          </p>
          <p className="text-muted">
            Squeeze the throat or raise Q: the same volume per second must pass through a smaller area, so the fluid speeds up (continuity), and by Bernoulli its pressure drops, which shows as the lower column over the throat. Changing ρ changes P₁ − P₂, but not Δh, because the columns hold the same fluid (Δh = (v₂² − v₁²)/2g, g = {G} m/s²).
          </p>
        </div>
      }
    >
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`Venturi tube: v1 ${res.v1.toFixed(2)} m/s, v2 ${res.v2.toFixed(2)} m/s, manometer columns differ by ${res.dh.toFixed(3)} m`}>
        <polygon points={[...pipeTop, ...pipeBottom.slice().reverse()].join(" ")} fill="color-mix(in oklab, #4FA3D9 22%, transparent)" />
        <polyline points={pipeTop.join(" ")} fill="none" stroke="#c8c8c8" strokeWidth={2} />
        <polyline points={pipeBottom.join(" ")} fill="none" stroke="#c8c8c8" strokeWidth={2} />
        {particles.map((p, i) => (
          <circle key={i} cx={p.x} cy={YC + p.s * halfHeight(p.x, r2)} r={2.2} fill="#F0F0F0" />
        ))}
        {tube(TUBE1, level1, "P₁")}
        {tube(TUBE2, level2, "P₂")}
        <line x1={TUBE1 + 8} y1={level1} x2={TUBE2 + 8} y2={level1} stroke="#FFB36B" strokeDasharray="3 3" />
        <line x1={TUBE2 - 8} y1={level2} x2={TUBE2 + 30} y2={level2} stroke="#FFB36B" strokeDasharray="3 3" />
        <line x1={TUBE2 + 24} y1={level1} x2={TUBE2 + 24} y2={level2} stroke="#FFB36B" strokeWidth={1.5} />
        <text x={TUBE2 + 30} y={(level1 + level2) / 2 + 4} fontSize={11} fill="#FFB36B">
          Δh = {res.dh < 1 ? `${(res.dh * 100).toFixed(1)} cm` : `${res.dh.toFixed(2)} m`}
        </text>
        <text x={8} y={YC + R1 + 16} fontSize={10} fill="#9a9a9a">
          A₁, v₁ = {res.v1.toFixed(2)} m/s
        </text>
        <text x={TUBE2} y={YC + R1 + 16} fontSize={10} textAnchor="middle" fill="#9a9a9a">
          A₂, v₂ = {res.v2.toFixed(2)} m/s
        </text>
        <text x={W - 8} y={YC + 4} fontSize={14} textAnchor="end" fill="#9a9a9a">
          →
        </text>
      </svg>
    </WidgetFrame>
  );
}
