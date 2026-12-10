import { useState } from "react";
import { Tex } from "@/components/math/Tex";
import { Segmented, Slider, WidgetFrame } from "./WidgetFrame";
import { capAtQ, capAtV, fmtSI, type CapState, type PlateParams } from "./em";

const C_POS = "#FF8A8A";
const C_NEG = "#7FB2FF";
const C_FIELD = "var(--accent)";
const MUTED = "#9A9A9A";
const btnClass = "cursor-pointer rounded-lg border border-line px-3 py-1 text-xs text-ink hover:border-[var(--accent)]";

const SIGMA0 = 5.3e-8; // C/m² at the defaults (100 cm², 2 mm, 12 V)
const E0 = 6000; // V/m at the defaults
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

type Row = { key: keyof CapState; label: string; unit: string };
const ROWS: Row[] = [
  { key: "C", label: "Capacitance C", unit: "F" },
  { key: "Q", label: "Charge Q", unit: "C" },
  { key: "V", label: "Voltage V", unit: "V" },
  { key: "E", label: "Field E", unit: "V/m" },
  { key: "U", label: "Energy U", unit: "J" },
];

function ratio(now: number, ref: number) {
  if (ref === 0) return "—";
  const r = now / ref;
  if (Math.abs(r - 1) < 5e-4) return "= same";
  return `${r > 1 ? "↑" : "↓"} ×${r.toFixed(2)}`;
}

function Symbols({ n, x0, w, y, sign, size = 14, opacity = 1 }: { n: number; x0: number; w: number; y: number; sign: "+" | "−"; size?: number; opacity?: number }) {
  return (
    <>
      {Array.from({ length: n }, (_, i) => (
        <text key={i} x={x0 + ((i + 0.5) * w) / n} y={y} fill={sign === "+" ? C_POS : C_NEG} fontSize={size} fontWeight={700} textAnchor="middle" dominantBaseline="middle" opacity={opacity}>
          {sign}
        </text>
      ))}
    </>
  );
}

/** Parallel-plate capacitor with a dielectric slab and a battery that can be disconnected (constant V vs constant Q). */
export default function CapacitorLab() {
  const [Acm, setA] = useState(100); // cm²
  const [dmm, setD] = useState(2); // mm
  const [kappa, setKappa] = useState(1);
  const [Vbat, setVbat] = useState(12);
  const [connected, setConnected] = useState(true);
  const [Qlocked, setQlocked] = useState(0);
  const p: PlateParams = { A: Acm * 1e-4, d: dmm * 1e-3, kappa };
  const now = connected ? capAtV(p, Vbat) : capAtQ(p, Qlocked);
  const [ref, setRef] = useState<CapState>(() => capAtV({ A: 0.01, d: 0.002, kappa: 1 }, 12));

  const toggle = (c: "on" | "off") => {
    const on = c === "on";
    if (on === connected) return;
    if (!on) setQlocked(now.Q);
    const next = on ? capAtV(p, Vbat) : now;
    setConnected(on);
    setRef(next);
  };

  // drawing
  const W = 400;
  const H = 250;
  const w = Math.max(80, 260 * Math.sqrt(Acm / 400));
  const x0 = 30 + (260 - w) / 2;
  const gap = 14 + 13 * dmm;
  const cy = 125;
  const yTop = cy - gap / 2;
  const yBot = cy + gap / 2;
  const nQ = Math.round(clamp((w * now.sigma) / SIGMA0 / 24, 1, 36));
  const nE = Math.round(clamp((w * now.E) / E0 / 26, 1, 32));
  const nB = kappa > 1 ? Math.round(clamp(nQ * (1 - 1 / kappa), 1, 36)) : 0;
  const bx = 345;

  return (
    <WidgetFrame
      title="Capacitor lab"
      controls={
        <>
          <Segmented
            label="Battery"
            value={connected ? "on" : "off"}
            onChange={toggle}
            options={[
              { value: "on", label: "Connected (V fixed)" },
              { value: "off", label: "Disconnected (Q fixed)" },
            ]}
          />
          <Slider label="Plate area A" value={Acm} min={25} max={400} step={5} onChange={setA} format={(v) => `${v} cm²`} />
          <Slider label="Separation d" value={dmm} min={0.5} max={10} step={0.1} onChange={setD} format={(v) => `${v.toFixed(1)} mm`} />
          <Slider label="Dielectric κ" value={kappa} min={1} max={10} step={0.1} onChange={setKappa} format={(v) => (v === 1 ? "1 (air)" : v.toFixed(1))} />
          {connected ? (
            <Slider label="Battery V" value={Vbat} min={1} max={24} step={0.5} onChange={setVbat} format={(v) => `${v} V`} />
          ) : (
            <p className="text-xs text-muted">Battery voltage is disconnected: the plates keep Q = {fmtSI(Qlocked, "C")}.</p>
          )}
          <button type="button" className={btnClass} onClick={() => setRef(now)}>
            Use current values as the reference
          </button>
        </>
      }
      caption="Pick a battery setting, then change d or κ and watch the ×ratios. Connected: V stays put, so a bigger C pulls on more charge and stores more energy. Disconnected: Q stays put, so a bigger C lowers V, E and U (the slab gets pulled in; you do negative work)."
    >
      <svg viewBox={`0 0 ${W} ${H}`} className="mx-auto block h-auto w-full max-w-[560px]" role="img" aria-label={`Parallel plates ${Acm} cm² apart by ${dmm} mm, κ = ${kappa}, V = ${now.V.toFixed(2)} V, battery ${connected ? "connected" : "disconnected"}`}>
        {/* dielectric slab */}
        {kappa > 1 && (
          <>
            <rect x={x0} y={yTop + 4} width={w} height={gap - 8} fill="#FFD38C" opacity={0.08 + 0.025 * kappa} />
            <text x={x0 + w - 4} y={yBot - 8} fill="#FFD38C" fontSize={10} textAnchor="end">
              κ = {kappa.toFixed(1)}
            </text>
            <Symbols n={nB} x0={x0} w={w} y={yTop + 11} sign="−" size={10} opacity={0.6} />
            <Symbols n={nB} x0={x0} w={w} y={yBot - 11} sign="+" size={10} opacity={0.6} />
          </>
        )}
        {/* field lines, top (+) to bottom (−) */}
        {Array.from({ length: nE }, (_, i) => {
          const x = x0 + ((i + 0.5) * w) / nE;
          return (
            <g key={i}>
              <line x1={x} y1={yTop + 5} x2={x} y2={yBot - 5} stroke={C_FIELD} strokeWidth={1.3} opacity={0.8} />
              {gap > 30 && <polygon points={`${x},${cy + 5} ${x - 3.5},${cy - 3} ${x + 3.5},${cy - 3}`} fill={C_FIELD} />}
            </g>
          );
        })}
        {/* plates */}
        <rect x={x0} y={yTop - 6} width={w} height={6} fill="#D0D0D0" />
        <rect x={x0} y={yBot} width={w} height={6} fill="#D0D0D0" />
        <Symbols n={nQ} x0={x0} w={w} y={yTop - 15} sign="+" />
        <Symbols n={nQ} x0={x0} w={w} y={yBot + 17} sign="−" />
        {/* wires and battery */}
        <polyline points={`${x0 + w},${yTop - 3} ${bx},${yTop - 3} ${bx},${cy - 12}`} fill="none" stroke={MUTED} strokeWidth={2} />
        <polyline points={`${x0 + w},${yBot + 3} ${bx},${yBot + 3} ${bx},${cy + 12}`} fill="none" stroke={MUTED} strokeWidth={2} />
        {connected ? (
          <>
            <line x1={bx - 16} y1={cy - 5} x2={bx + 16} y2={cy - 5} stroke="#F0F0F0" strokeWidth={2.5} />
            <line x1={bx - 9} y1={cy + 5} x2={bx + 9} y2={cy + 5} stroke="#F0F0F0" strokeWidth={5} />
            <line x1={bx} y1={cy - 12} x2={bx} y2={cy - 5} stroke={MUTED} strokeWidth={2} />
            <line x1={bx} y1={cy + 5} x2={bx} y2={cy + 12} stroke={MUTED} strokeWidth={2} />
            <text x={bx + 20} y={cy + 4} fill="#F0F0F0" fontSize={12}>
              {Vbat} V
            </text>
          </>
        ) : (
          <>
            <line x1={bx} y1={cy - 12} x2={bx + 14} y2={cy - 20} stroke={MUTED} strokeWidth={2} />
            <text x={bx + 6} y={cy + 30} fill={MUTED} fontSize={11} textAnchor="middle">
              open
            </text>
          </>
        )}
        <text x={x0} y={22} fill={MUTED} fontSize={11}>
          d = {dmm.toFixed(1)} mm · A = {Acm} cm² (side view, gap exaggerated)
        </text>
        <text x={x0} y={H - 10} fill={MUTED} fontSize={11}>
          line spacing ∝ 1/E · symbols ∝ σ = Q/A{kappa > 1 ? " · small ∓: bound charge on the slab" : ""}
        </text>
      </svg>
      <table className="mt-2 w-full text-left font-mono text-xs text-ink">
        <thead className="text-muted">
          <tr>
            <th className="py-1 pr-2 font-normal">quantity</th>
            <th className="py-1 pr-2 font-normal">now</th>
            <th className="py-1 font-normal">vs reference</th>
          </tr>
        </thead>
        <tbody>
          {ROWS.map((r) => (
            <tr key={r.key} className="border-t border-line">
              <td className="py-1 pr-2">{r.label}</td>
              <td className="py-1 pr-2">{fmtSI(now[r.key], r.unit)}</td>
              <td className="py-1">{ratio(now[r.key], ref[r.key])}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 text-sm">
        <Tex tex="C = \frac{\kappa\varepsilon_0 A}{d},\quad Q = CV,\quad E = \frac{V}{d},\quad U = \tfrac12 CV^2 = \frac{Q^2}{2C}" />
      </p>
    </WidgetFrame>
  );
}
