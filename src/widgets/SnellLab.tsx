import { useState } from "react";
import { Tex } from "@/components/math/Tex";
import { Segmented, Slider, WidgetFrame } from "./WidgetFrame";
import { DEG, brewsterAngle, criticalAngle, fresnel, refractionAngle } from "./optics";

type Preset = "air" | "water" | "glass" | "diamond";
const PRESETS: Record<Preset, number> = { air: 1.0, water: 1.33, glass: 1.5, diamond: 2.42 };
const PRESET_OPTIONS = (Object.keys(PRESETS) as Preset[]).map((k) => ({ value: k, label: `${k} ${PRESETS[k].toFixed(2)}` }));

function presetOf(n: number): Preset | "" {
  for (const k of Object.keys(PRESETS) as Preset[]) if (Math.abs(PRESETS[k] - n) < 0.005) return k;
  return "";
}

const INC = "#FFB36B";
const REF = "#F0F0F0";
const TRN = "#7ED6FF";

// Ray picture
const W = 360;
const H = 240;
const HX = W / 2;
const HY = H / 2;
const R = 105;

// Reflectance plot
const PW = 360;
const PH = 170;
const PL = 34;
const PR = 10;
const PT = 10;
const PB = 28;
const px = (deg: number) => PL + (deg / 90) * (PW - PL - PR);
const py = (r: number) => PT + (1 - r) * (PH - PT - PB);

function arcPath(cx: number, cy: number, r: number, a0: number, a1: number): string {
  // angles measured in SVG coordinates (radians, y down)
  const x0 = cx + r * Math.cos(a0);
  const y0 = cy + r * Math.sin(a0);
  const x1 = cx + r * Math.cos(a1);
  const y1 = cy + r * Math.sin(a1);
  const large = Math.abs(a1 - a0) > Math.PI ? 1 : 0;
  const sweep = a1 > a0 ? 1 : 0;
  return `M${x0},${y0} A${r},${r} 0 ${large} ${sweep} ${x1},${y1}`;
}

/** Refraction and reflection at a flat interface: Snell's law, total internal reflection, Fresnel reflectance. */
export default function SnellLab() {
  const [n1, setN1] = useState(1.0);
  const [n2, setN2] = useState(1.5);
  const [deg1, setDeg1] = useState(40);

  const th1 = deg1 * DEG;
  const th2 = refractionAngle(n1, n2, th1);
  const thc = criticalAngle(n1, n2);
  const thB = brewsterAngle(n1, n2);
  const { Rs, Rp, tir } = fresnel(n1, n2, th1);
  const Ravg = (Rs + Rp) / 2;

  // Incident ray comes in from upper left, hits (HX, HY).
  const ix = HX - R * Math.sin(th1);
  const iy = HY - R * Math.cos(th1);
  const rx = HX + R * Math.sin(th1);
  const ry = iy;
  const tx = th2 === null ? HX : HX + R * Math.sin(th2);
  const ty = th2 === null ? HY : HY + R * Math.cos(th2);

  const reflOpacity = tir ? 1 : 0.25 + 0.75 * Math.sqrt(Ravg);
  const reflWidth = tir ? 3.2 : 1.2 + 2 * Ravg;
  const transWidth = 1.2 + 2 * (1 - Ravg);

  // Fresnel curves
  const curve = (pick: (r: { Rs: number; Rp: number }) => number) => {
    const pts: string[] = [];
    for (let i = 0; i <= 180; i++) {
      const d = i * 0.5;
      pts.push(`${px(d).toFixed(1)},${py(pick(fresnel(n1, n2, Math.min(d, 89.999) * DEG))).toFixed(1)}`);
    }
    return pts.join(" ");
  };

  const fmtDeg = (r: number) => `${(r / DEG).toFixed(1)}^\\circ`;
  const tint = (n: number) => `color-mix(in oklab, var(--accent) ${Math.round(Math.min(40, (n - 1) * 25))}%, transparent)`;

  return (
    <WidgetFrame
      title="Snell's law lab"
      controls={
        <>
          <Slider label="Angle θ₁" value={deg1} min={0} max={89} step={0.5} onChange={setDeg1} format={(v) => `${v.toFixed(1)}°`} />
          <Slider label="n₁ (top)" value={n1} min={1} max={2.5} step={0.01} onChange={setN1} format={(v) => v.toFixed(2)} />
          <Segmented<Preset | ""> label="Medium 1" options={PRESET_OPTIONS} value={presetOf(n1)} onChange={(p) => { if (p) setN1(PRESETS[p]); }} />
          <Slider label="n₂ (bottom)" value={n2} min={1} max={2.5} step={0.01} onChange={setN2} format={(v) => v.toFixed(2)} />
          <Segmented<Preset | ""> label="Medium 2" options={PRESET_OPTIONS} value={presetOf(n2)} onChange={(p) => { if (p) setN2(PRESETS[p]); }} />
        </>
      }
      caption={
        <div className="space-y-1 text-sm">
          <p>
            {th2 === null ? (
              <Tex tex={`n_1\\sin\\theta_1 = ${(n1 * Math.sin(th1)).toFixed(3)} > n_2 \\Rightarrow \\text{total internal reflection}`} />
            ) : (
              <Tex tex={`n_1\\sin\\theta_1 = n_2\\sin\\theta_2:\\ ${n1.toFixed(2)}\\sin ${fmtDeg(th1)} = ${n2.toFixed(2)}\\sin ${fmtDeg(th2)}`} />
            )}
          </p>
          <p>
            <Tex
              tex={`${thc !== null ? `\\theta_c = \\arcsin\\frac{n_2}{n_1} = ${fmtDeg(thc)},\\quad ` : ""}\\theta_B = \\arctan\\frac{n_2}{n_1} = ${fmtDeg(thB)},\\quad R_s = ${(Rs * 100).toFixed(1)}\\%,\\ R_p = ${(Rp * 100).toFixed(1)}\\%`}
            />
          </p>
          <p className="text-muted">
            Going into a denser medium the ray bends toward the normal. Now put the denser medium on top (e.g. glass over air) and raise θ₁ past the critical angle: the refracted ray vanishes and all the light reflects. In the graph, p-polarized reflection drops to zero at Brewster's angle.
          </p>
        </div>
      }
    >
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full rounded-lg" role="img" aria-label={`Ray hitting an interface at ${deg1.toFixed(1)} degrees from the normal; ${th2 === null ? "total internal reflection" : `refracted at ${(th2 / DEG).toFixed(1)} degrees`}`}>
        <rect x={0} y={0} width={W} height={HY} fill={tint(n1)} />
        <rect x={0} y={HY} width={W} height={H - HY} fill={tint(n2)} />
        <line x1={0} y1={HY} x2={W} y2={HY} stroke="currentColor" className="text-muted" strokeWidth={1} />
        <line x1={HX} y1={8} x2={HX} y2={H - 8} stroke="currentColor" className="text-muted" strokeDasharray="4 4" strokeWidth={1} />
        <text x={HX + 4} y={16} fontSize={9} fill="currentColor" className="text-muted">normal</text>
        <text x={6} y={16} fontSize={11} fill="currentColor">n₁ = {n1.toFixed(2)} {presetOf(n1) && `(${presetOf(n1)})`}</text>
        <text x={6} y={H - 8} fontSize={11} fill="currentColor">n₂ = {n2.toFixed(2)} {presetOf(n2) && `(${presetOf(n2)})`}</text>

        {/* angle arcs: SVG angle of "up" is −90°, "down" is +90° */}
        {deg1 > 1 && <path d={arcPath(HX, HY, 30, -Math.PI / 2 - th1, -Math.PI / 2)} fill="none" stroke={INC} strokeWidth={1.2} />}
        {deg1 > 1 && (
          <text x={HX - 30 * Math.sin(th1 / 2) - 4} y={HY - 36 * Math.cos(th1 / 2)} fontSize={10} fill={INC} textAnchor="end">
            θ₁ {deg1.toFixed(1)}°
          </text>
        )}
        {th2 !== null && th2 > 1 * DEG && <path d={arcPath(HX, HY, 30, Math.PI / 2 - th2, Math.PI / 2)} fill="none" stroke={TRN} strokeWidth={1.2} />}
        {th2 !== null && (
          <text x={HX + 36 * Math.sin(th2 / 2) + 4} y={HY + 40 * Math.cos(th2 / 2)} fontSize={10} fill={TRN}>
            θ₂ {(th2 / DEG).toFixed(1)}°
          </text>
        )}

        {/* rays */}
        <line x1={ix} y1={iy} x2={HX} y2={HY} stroke={INC} strokeWidth={3} />
        <line x1={HX} y1={HY} x2={rx} y2={ry} stroke={REF} strokeWidth={reflWidth} opacity={reflOpacity} strokeDasharray={tir ? undefined : "6 3"} />
        {th2 !== null && <line x1={HX} y1={HY} x2={tx} y2={ty} stroke={TRN} strokeWidth={transWidth} />}
        <text x={ix} y={iy - 4} fontSize={10} fill={INC} textAnchor="middle">incident</text>
        <text x={rx} y={ry - 4} fontSize={10} fill={REF} textAnchor="middle">
          reflected {tir ? "(100%)" : `(${(Ravg * 100).toFixed(0)}%)`}
        </text>
        {th2 !== null ? (
          <text x={Math.min(tx + 4, W - 70)} y={Math.min(ty + 12, H - 22)} fontSize={10} fill={TRN}>refracted</text>
        ) : (
          <text x={HX + 8} y={HY + 22} fontSize={10} fill={TRN}>no refracted ray (TIR)</text>
        )}
      </svg>

      <svg viewBox={`0 0 ${PW} ${PH}`} className="mt-3 w-full" role="img" aria-label="Fresnel reflectance for s and p polarization versus angle of incidence">
        <g stroke="currentColor" className="text-muted" strokeWidth={1}>
          <line x1={PL} y1={py(0)} x2={px(90)} y2={py(0)} />
          <line x1={PL} y1={py(0)} x2={PL} y2={py(1)} />
          {[0.25, 0.5, 0.75, 1].map((r) => (
            <line key={r} x1={PL} y1={py(r)} x2={px(90)} y2={py(r)} opacity={0.25} />
          ))}
        </g>
        {[0, 30, 60, 90].map((d) => (
          <text key={d} x={px(d)} y={py(0) + 12} fontSize={9} textAnchor="middle" fill="currentColor" className="text-muted">{d}°</text>
        ))}
        {[0, 0.5, 1].map((r) => (
          <text key={r} x={PL - 4} y={py(r) + 3} fontSize={9} textAnchor="end" fill="currentColor" className="text-muted">{r}</text>
        ))}
        <text x={(PL + PW) / 2} y={PH - 2} fontSize={9} textAnchor="middle" fill="currentColor" className="text-muted">angle of incidence θ₁</text>

        {thc !== null && (
          <g>
            <rect x={px(thc / DEG)} y={py(1)} width={px(90) - px(thc / DEG)} height={py(0) - py(1)} fill="#FFB36B" opacity={0.08} />
            <line x1={px(thc / DEG)} y1={py(0)} x2={px(thc / DEG)} y2={py(1)} stroke="#FFB36B" strokeDasharray="3 3" />
            <text x={px(thc / DEG) + 3} y={py(0.5)} fontSize={9} fill="#FFB36B">θc (TIR)</text>
          </g>
        )}
        <line x1={px(thB / DEG)} y1={py(0)} x2={px(thB / DEG)} y2={py(1)} stroke="#B9A7FF" strokeDasharray="2 2" />
        <text x={px(thB / DEG) + 3} y={py(0.92)} fontSize={9} fill="#B9A7FF">θB {(thB / DEG).toFixed(1)}°</text>

        <polyline points={curve((r) => r.Rs)} fill="none" stroke={TRN} strokeWidth={2} />
        <polyline points={curve((r) => r.Rp)} fill="none" stroke={INC} strokeWidth={2} strokeDasharray="5 3" />
        <line x1={px(deg1)} y1={py(0)} x2={px(deg1)} y2={py(1)} stroke="currentColor" strokeWidth={1} opacity={0.6} />
        <circle cx={px(deg1)} cy={py(Rs)} r={3.5} fill={TRN} />
        <circle cx={px(deg1)} cy={py(Rp)} r={3.5} fill={INC} />
        <g fontSize={9}>
          <line x1={PL + 8} y1={PT + 8} x2={PL + 26} y2={PT + 8} stroke={TRN} strokeWidth={2} />
          <text x={PL + 30} y={PT + 11} fill={TRN}>Rs (solid)</text>
          <line x1={PL + 8} y1={PT + 22} x2={PL + 26} y2={PT + 22} stroke={INC} strokeWidth={2} strokeDasharray="5 3" />
          <text x={PL + 30} y={PT + 25} fill={INC}>Rp (dashed)</text>
        </g>
      </svg>
    </WidgetFrame>
  );
}
