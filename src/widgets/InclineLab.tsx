import { useState } from "react";
import { Tex } from "@/components/math/Tex";
import { Slider, WidgetFrame } from "./WidgetFrame";
import { incline } from "./mechanics";

const C_W = "#F79BD3";
const C_N = "#5FF4D0";
const C_F = "#FFB36B";
const C_P = "#7FB2FF";

type P = [number, number];

function Arrow({ from, vec, color, label, dashed = false }: { from: P; vec: P; color: string; label: string; dashed?: boolean }) {
  const len = Math.hypot(vec[0], vec[1]);
  if (len < 2) return null;
  const ux = vec[0] / len;
  const uy = vec[1] / len;
  const tip: P = [from[0] + vec[0], from[1] + vec[1]];
  const hl = Math.min(10, len * 0.5);
  const base: P = [tip[0] - ux * hl, tip[1] - uy * hl];
  const head = `${tip[0]},${tip[1]} ${base[0] - uy * 5},${base[1] + ux * 5} ${base[0] + uy * 5},${base[1] - ux * 5}`;
  return (
    <g>
      <line x1={from[0]} y1={from[1]} x2={base[0]} y2={base[1]} stroke={color} strokeWidth={3} strokeDasharray={dashed ? "6 4" : undefined} />
      <polygon points={head} fill={color} />
      <text
        x={tip[0] + ux * 12}
        y={tip[1] + uy * 12}
        fill={color}
        fontSize={14}
        fontWeight={600}
        textAnchor="middle"
        dominantBaseline="middle"
      >
        {label}
      </text>
    </g>
  );
}

/** Block on an incline with static and kinetic friction and an optional push along the slope. */
export default function InclineLab() {
  const [ang, setAng] = useState(25);
  const [m, setM] = useState(2);
  const [muS, setMuS] = useState(0.5);
  const [muK, setMuK] = useState(0.3);
  const [F, setF] = useState(0);
  const mk = Math.min(muK, muS);
  const r = incline({ angleDeg: ang, m, muS, muK: mk, F });

  // geometry (SVG units; y down). Slope rises from bottom-left at angle θ.
  const th = (ang * Math.PI) / 180;
  const x0 = 40;
  const y0 = 280;
  const L = 300;
  const top: P = [x0 + L * Math.cos(th), y0 - L * Math.sin(th)];
  const u: P = [Math.cos(th), -Math.sin(th)]; // up the slope
  const n: P = [-Math.sin(th), -Math.cos(th)]; // out of the surface
  const half = 22;
  const c: P = [x0 + 0.55 * L * u[0] + half * n[0], y0 + 0.55 * L * u[1] + half * n[1]];
  const biggest = Math.max(r.W, Math.abs(F), r.N, Math.abs(r.friction), 1e-9);
  const s = 110 / biggest; // px per newton: all arrows share one scale
  const thc = (r.criticalDeg * Math.PI) / 180;
  const Lc = Math.min(L, 250 / Math.max(Math.sin(thc), 1e-3));

  const state =
    r.state === "rest"
      ? `stays at rest (static friction ${Math.abs(r.friction).toFixed(2)} N of a possible ${r.fsMax.toFixed(2)} N)`
      : `${r.state}, a = ${Math.abs(r.a).toFixed(2)} m/s² ${r.a > 0 ? "up" : "down"} the slope`;

  return (
    <WidgetFrame
      title="Block on an incline"
      controls={
        <>
          <Slider label="Angle θ" value={ang} min={0} max={60} step={0.5} onChange={setAng} format={(x) => `${x.toFixed(1)}°`} />
          <Slider label="Mass m" value={m} min={0.5} max={10} step={0.1} onChange={setM} format={(x) => `${x.toFixed(1)} kg`} />
          <Slider label="μs (static)" value={muS} min={0} max={1} step={0.01} onChange={setMuS} format={(x) => x.toFixed(2)} />
          <Slider label="μk (kinetic)" value={mk} min={0} max={1} step={0.01} onChange={setMuK} format={(x) => `${x.toFixed(2)}${muK > muS ? " (≤ μs)" : ""}`} />
          <Slider label="Push F (up slope)" value={F} min={-50} max={100} step={1} onChange={setF} format={(x) => `${x.toFixed(0)} N`} />
        </>
      }
      caption={
        <div className="space-y-1">
          <p className="font-mono text-xs text-ink">
            W = mg = {r.W.toFixed(2)} N · mg sin θ = {r.Wpar.toFixed(2)} N · N = mg cos θ = {r.N.toFixed(2)} N · friction ={" "}
            {Math.abs(r.friction).toFixed(2)} N {r.friction > 0 ? "up" : r.friction < 0 ? "down" : ""} the slope
          </p>
          <p className="font-semibold text-ink">
            The block {state}.
          </p>
          <p>
            <Tex
              tex={`\\tan\\theta_c = \\mu_s \\Rightarrow \\theta_c = ${r.criticalDeg.toFixed(1)}^\\circ,\\qquad ${r.state === "rest" ? "|f_s| \\le \\mu_s N" : "a = \\dfrac{F - mg\\sin\\theta \\mp \\mu_k mg\\cos\\theta}{m}"}`}
            />
          </p>
          <p>
            With no push, raise the angle slowly: the block holds until θ passes the dashed critical angle θc, then slides with the
            smaller kinetic friction. Add a push F to hold it in place or drive it up the slope, and watch friction flip direction. All
            arrows share one scale.
          </p>
        </div>
      }
    >
      <svg viewBox="0 -20 420 410" className="mx-auto block h-auto w-full max-w-[560px]" role="img" aria-label={`Free-body diagram: block on a ${ang} degree incline; it ${state}`}>
        <polygon points={`${x0},${y0} ${top[0]},${y0} ${top[0]},${top[1]}`} fill="color-mix(in oklab, var(--accent) 10%, transparent)" stroke="#9A9A9A" strokeWidth={1.5} />
        <line x1={x0} y1={y0} x2={x0 + Lc * Math.cos(thc)} y2={y0 - Lc * Math.sin(thc)} stroke="#9A9A9A" strokeWidth={1} strokeDasharray="4 4" />
        <text x={x0 + Lc * Math.cos(thc) + 4} y={y0 - Lc * Math.sin(thc)} fill="#9A9A9A" fontSize={12}>
          θc
        </text>
        <path d={`M ${x0 + 46} ${y0} A 46 46 0 0 0 ${x0 + 46 * Math.cos(th)} ${y0 - 46 * Math.sin(th)}`} fill="none" stroke="#D0D0D0" strokeWidth={1.2} />
        <text x={x0 + 54} y={y0 - 8} fill="#D0D0D0" fontSize={13}>
          θ
        </text>
        <g transform={`translate(${c[0]} ${c[1]}) rotate(${-ang})`}>
          <rect x={-30} y={-half} width={60} height={2 * half} rx={4} fill="#3a3a3a" stroke="#D0D0D0" strokeWidth={1.5} />
          <text x={0} y={5} fill="#F0F0F0" fontSize={12} textAnchor="middle">
            {m.toFixed(1)} kg
          </text>
        </g>
        <Arrow from={c} vec={[0, r.W * s]} color={C_W} label="mg" />
        <Arrow from={c} vec={[n[0] * r.N * s, n[1] * r.N * s]} color={C_N} label="N" />
        <Arrow from={c} vec={[u[0] * r.friction * s, u[1] * r.friction * s]} color={C_F} label={r.state === "rest" ? "fs" : "fk"} dashed />
        <Arrow from={c} vec={[u[0] * F * s, u[1] * F * s]} color={C_P} label="F" />
        {r.state !== "rest" && (
          <text x={210} y={24} fill="#F0F0F0" fontSize={14} textAnchor="middle">
            sliding {r.state === "slides up" ? "up ↗" : "down ↙"}
          </text>
        )}
      </svg>
    </WidgetFrame>
  );
}
