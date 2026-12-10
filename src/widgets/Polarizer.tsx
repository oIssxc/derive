import { useState } from "react";
import { Tex } from "@/components/math/Tex";
import { Slider, WidgetFrame } from "./WidgetFrame";
import { DEG, polarizerChain } from "./optics";

const W = 360;
const H = 150;
const CY = 62;
const R = 21;
const FIELD = "#FFB36B";
const POL = "#B9A7FF";

function dir(angle: number): [number, number] {
  // angle measured from vertical, clockwise on screen
  return [Math.sin(angle), -Math.cos(angle)];
}

function PolarizerDisk({ x, axis, label }: { x: number; axis: number; label: string }) {
  const [ux, uy] = dir(axis);
  const [vx, vy] = [-uy, ux];
  const slats = [-14, -7, 0, 7, 14];
  return (
    <g>
      <circle cx={x} cy={CY} r={R} fill={POL} fillOpacity={0.12} stroke={POL} strokeWidth={1.5} />
      {slats.map((o) => {
        const half = Math.sqrt(Math.max(0, R * R - o * o)) - 2;
        return (
          <line
            key={o}
            x1={x + vx * o - ux * half}
            y1={CY + vy * o - uy * half}
            x2={x + vx * o + ux * half}
            y2={CY + vy * o + uy * half}
            stroke={POL}
            strokeWidth={o === 0 ? 2 : 0.8}
            opacity={o === 0 ? 1 : 0.6}
          />
        );
      })}
      <text x={x} y={CY + R + 13} fontSize={9} textAnchor="middle" fill={POL}>{label}</text>
      <text x={x} y={CY + R + 23} fontSize={9} textAnchor="middle" fill="currentColor" className="text-muted">{`${Math.round(axis / DEG)}°`}</text>
    </g>
  );
}

/** Double-headed field arrow along `axis`; unpolarized light is a star of directions. */
function FieldView({ x, axis, amp, label }: { x: number; axis: number | null; amp: number; label: string }) {
  const len = Math.max(0, amp) * (R - 1);
  const angles = axis === null ? [0, 45, 90, 135].map((d) => d * DEG) : [axis];
  return (
    <g>
      <circle cx={x} cy={CY} r={R} fill="none" stroke="currentColor" className="text-muted" strokeWidth={0.6} strokeDasharray="2 3" />
      {len > 0.5 &&
        angles.map((a) => {
          const [ux, uy] = dir(a);
          const x1 = x - ux * len;
          const y1 = CY - uy * len;
          const x2 = x + ux * len;
          const y2 = CY + uy * len;
          return <line key={a} x1={x1} y1={y1} x2={x2} y2={y2} stroke={FIELD} strokeWidth={2} markerStart="url(#pol-arrow)" markerEnd="url(#pol-arrow)" />;
        })}
      {len <= 0.5 && (
        <text x={x} y={CY + 3} fontSize={9} textAnchor="middle" fill="currentColor" className="text-muted">dark</text>
      )}
      <text x={x} y={CY - R - 6} fontSize={9} textAnchor="middle" fill={FIELD}>{label}</text>
    </g>
  );
}

/** Unpolarized light through a polarizer, an optional middle polarizer and an analyzer (Malus's law). */
export default function Polarizer() {
  const [theta, setTheta] = useState(90);
  const [middle, setMiddle] = useState(false);
  const [phi, setPhi] = useState(45);

  const axes = middle ? [0, phi * DEG, theta * DEG] : [0, theta * DEG];
  const stages = polarizerChain(1, axes);
  const Ifinal = stages[stages.length - 1]?.I ?? 0;
  // Field amplitude ∝ √I, scaled so unpolarized light (I0) fills the circle.
  const amp = (I: number) => Math.sqrt(I);

  // Layout: field, polarizer, field, … , field
  const items = 2 * axes.length + 1;
  const step = (W - 40) / (items - 1);
  const xs = Array.from({ length: items }, (_, i) => 20 + i * step);
  const names = middle ? ["polarizer", "middle", "analyzer"] : ["polarizer", "analyzer"];

  const pct = (I: number) => `${(I * 100).toFixed(1)}\\%`;
  const I1 = stages[0]?.I ?? 0;

  let tex = `I_1 = \\tfrac12 I_0 = ${pct(I1)}\\,I_0`;
  if (middle) {
    const I2 = stages[1]?.I ?? 0;
    tex += `,\\quad I_2 = I_1\\cos^2 ${phi}^\\circ = ${pct(I2)}\\,I_0,\\quad I_3 = I_2\\cos^2 ${Math.abs(theta - phi)}^\\circ = ${pct(Ifinal)}\\,I_0`;
  } else {
    tex += `,\\quad I_2 = I_1\\cos^2 ${theta}^\\circ = ${pct(Ifinal)}\\,I_0`;
  }

  return (
    <WidgetFrame
      title="Polarizers and Malus's law"
      controls={
        <>
          <Slider label="Analyzer θ" value={theta} min={0} max={180} step={1} onChange={setTheta} format={(v) => `${v}°`} />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="accent-[var(--accent)]" checked={middle} onChange={(e) => setMiddle(e.target.checked)} />
            <span>Insert a middle polarizer</span>
          </label>
          {middle && <Slider label="Middle φ" value={phi} min={0} max={180} step={1} onChange={setPhi} format={(v) => `${v}°`} />}
        </>
      }
      caption={
        <div className="space-y-1 text-sm">
          <p>
            <Tex tex={tex} />
          </p>
          <p className="text-muted">
            Cross the analyzer at 90°: no light gets through. Now insert a middle polarizer at 45°: adding a filter <em>lets light through</em> (I₀/8), because each polarizer projects the field onto its own axis. Angles are measured from the first polarizer's (vertical) axis; arrows show the electric field after each element, with length ∝ √I.
          </p>
        </div>
      }
    >
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`Unpolarized light through ${axes.length} polarizers; transmitted intensity ${(Ifinal * 100).toFixed(1)} percent of the incident intensity`}>
        <defs>
          <marker id="pol-arrow" viewBox="0 0 6 6" refX="5" refY="3" markerWidth="4" markerHeight="4" orient="auto-start-reverse">
            <path d="M0,0 L6,3 L0,6 z" fill={FIELD} />
          </marker>
        </defs>
        {/* beam */}
        <line x1={0} y1={CY} x2={W} y2={CY} stroke={FIELD} strokeWidth={1} opacity={0.25} />
        {xs.map((x, i) => {
          if (i % 2 === 1) {
            const k = (i - 1) / 2;
            const st = stages[k];
            return st ? <PolarizerDisk key={i} x={x} axis={st.axis} label={names[k] ?? ""} /> : null;
          }
          if (i === 0) return <FieldView key={i} x={x} axis={null} amp={amp(1) * 0.9} label="I₀ (unpol.)" />;
          const st = stages[i / 2 - 1];
          return st ? <FieldView key={i} x={x} axis={st.axis} amp={amp(st.I) * 1.27} label={`${(st.I * 100).toFixed(1)}%`} /> : null;
        })}
        {/* transmitted-intensity bar */}
        <g transform={`translate(20, ${H - 16})`}>
          <rect x={0} y={0} width={W - 40} height={8} rx={4} fill="currentColor" className="text-muted" opacity={0.2} />
          <rect x={0} y={0} width={(W - 40) * 2 * Ifinal} height={8} rx={4} fill={FIELD} />
          <text x={W - 40} y={-3} fontSize={9} textAnchor="end" fill="currentColor" className="text-muted">
            transmitted {(Ifinal * 100).toFixed(1)}% of I₀ (bar full = I₀/2)
          </text>
        </g>
      </svg>
    </WidgetFrame>
  );
}
