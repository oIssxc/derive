import { useMemo, useState } from "react";
import { Tex } from "@/components/math/Tex";
import { Segmented, Slider, WidgetFrame } from "./WidgetFrame";
import {
  DEG,
  fringeSpacing,
  principalMaxima,
  screenPosition,
  sinThetaOnScreen,
  singleSlitMinima,
  slitIntensity,
  wavelengthToRgb,
  type SlitMode,
  type SlitParams,
} from "./optics";

const MODE_OPTIONS: { value: SlitMode; label: string }[] = [
  { value: "double", label: "Double slit" },
  { value: "single", label: "Single slit" },
  { value: "grating", label: "Grating" },
];

const W = 360;
const PH = 150; // plot height
const PT = 8;
const PB = 22;
const SCREEN_H = 34;
const SAMPLES = 4000;

/** Default slit geometry for each mode (micrometres). */
const DEFAULTS: Record<SlitMode, { d: number; a: number; N: number }> = {
  double: { d: 250, a: 50, N: 2 },
  single: { d: 250, a: 60, N: 1 },
  grating: { d: 2, a: 0.5, N: 6 },
};

/** Ranges of the slit sliders (µm) for each mode. */
const RANGES: Record<SlitMode, { d: [number, number, number]; a: [number, number, number] }> = {
  double: { d: [50, 500, 10], a: [10, 100, 1] },
  single: { d: [50, 1000, 10], a: [10, 200, 1] },
  grating: { d: [1, 10, 0.1], a: [0.2, 5, 0.1] },
};

function fmtLen(m: number): string {
  const a = Math.abs(m);
  if (a >= 1) return `${m.toFixed(2)} m`;
  if (a >= 0.01) return `${(m * 100).toFixed(2)} cm`;
  return `${(m * 1000).toFixed(2)} mm`;
}

/** Interference and diffraction: two slits, one slit, or an N-slit grating, with the pattern on a screen. */
export default function DoubleSlit({ mode: mode0 = "double" }: { mode?: SlitMode }) {
  const [mode, setMode] = useState<SlitMode>(mode0);
  const [nm, setNm] = useState(550);
  const [dUm, setDUm] = useState(DEFAULTS[mode0].d);
  const [aUm, setAUm] = useState(DEFAULTS[mode0].a);
  const [N, setN] = useState(DEFAULTS[mode0].N > 2 ? DEFAULTS[mode0].N : 6);
  const [L, setL] = useState(1);

  const switchMode = (m: SlitMode) => {
    setMode(m);
    setDUm(DEFAULTS[m].d);
    setAUm(DEFAULTS[m].a);
  };

  const lambda = nm * 1e-9;
  const aEff = mode === "single" ? aUm : Math.min(aUm, dUm);
  const p: SlitParams = { lambda, d: dUm * 1e-6, a: aEff * 1e-6, N: mode === "grating" ? N : 2 };
  const [r, g, b] = wavelengthToRgb(nm);
  const color = `rgb(${r},${g},${b})`;

  // Screen half-width: fixed by geometry (using the longest wavelength) so that changing λ visibly moves the fringes.
  const Y = mode === "grating" ? L * Math.tan(70 * DEG) : (mode === "single" ? 3.5 : 2.2) * ((750e-9 * L) / p.a);

  const { pts, cols } = useMemo(() => {
    const pp: SlitParams = { lambda: nm * 1e-9, d: dUm * 1e-6, a: aEff * 1e-6, N: mode === "grating" ? N : 2 };
    const ys: number[] = [];
    for (let i = 0; i <= SAMPLES; i++) ys.push(-Y + (2 * Y * i) / SAMPLES);
    // make sure sharp peaks are sampled exactly
    if (mode !== "single") {
      for (const mx of principalMaxima(pp.d, pp.lambda)) {
        const y = screenPosition(mx.sinTheta, L);
        if (Math.abs(y) < Y) ys.push(y);
      }
      ys.sort((u, v) => u - v);
    }
    const ncol = 180;
    const cols = new Array<number>(ncol).fill(0);
    const pts: string[] = [];
    for (const y of ys) {
      const I = slitIntensity(mode, pp, sinThetaOnScreen(y, L));
      const x = ((y + Y) / (2 * Y)) * W;
      pts.push(`${x.toFixed(2)},${(PT + (1 - I) * (PH - PT - PB)).toFixed(2)}`);
      const c = Math.min(ncol - 1, Math.floor(((y + Y) / (2 * Y)) * ncol));
      cols[c] = Math.max(cols[c] ?? 0, I);
    }
    return { pts: pts.join(" "), cols };
  }, [mode, nm, dUm, aEff, N, L, Y]);

  const xOf = (y: number) => ((y + Y) / (2 * Y)) * W;

  // Markers: bright fringes (double/grating) or dark fringes (single).
  const markers =
    mode === "single"
      ? singleSlitMinima(p.a, p.lambda).map((m) => ({ m: m.m, y: screenPosition(m.sinTheta, L) }))
      : principalMaxima(p.d, p.lambda).map((m) => ({ m: m.m, y: screenPosition(m.sinTheta, L) }));
  const visibleMarkers = markers.filter((m) => Math.abs(m.y) < Y);
  const sparse = visibleMarkers.length <= 15;
  const showTicks = visibleMarkers.length <= 60;

  let readout: string;
  if (mode === "double") {
    readout = `\\Delta y = \\frac{\\lambda L}{d} = \\text{${fmtLen(fringeSpacing(lambda, L, p.d))}},\\quad \\text{envelope zeros } a\\sin\\theta = m\\lambda:\\ y_1 = \\text{${fmtLen(screenPosition(lambda / p.a, L))}}`;
  } else if (mode === "single") {
    readout = `a\\sin\\theta = m\\lambda:\\ \\text{first dark at } y_1 = \\text{${fmtLen(screenPosition(lambda / p.a, L))}},\\ \\text{central width} \\approx \\frac{2\\lambda L}{a} = \\text{${fmtLen((2 * lambda * L) / p.a)}}`;
  } else {
    const s1 = lambda / p.d;
    readout = `d\\sin\\theta = m\\lambda:\\ ${s1 < 1 ? `\\theta_1 = ${(Math.asin(s1) / DEG).toFixed(1)}^\\circ` : "\\text{no first order}"},\\ \\text{orders } |m| \\le ${Math.floor(p.d / lambda)},\\ ${(1000 / dUm).toFixed(0)}\\ \\text{lines/mm}`;
  }

  const R = RANGES[mode];

  return (
    <WidgetFrame
      title={mode === "grating" ? "Diffraction grating" : mode === "single" ? "Single-slit diffraction" : "Double-slit interference"}
      controls={
        <>
          <Segmented label="Aperture" options={MODE_OPTIONS} value={mode} onChange={switchMode} />
          <Slider label="Wavelength λ" value={nm} min={380} max={750} step={1} onChange={setNm} format={(v) => `${v} nm`} />
          {mode !== "single" && (
            <Slider label="Separation d" value={dUm} min={R.d[0]} max={R.d[1]} step={R.d[2]} onChange={setDUm} format={(v) => `${v.toFixed(mode === "grating" ? 1 : 0)} µm`} />
          )}
          <Slider label="Slit width a" value={aUm} min={R.a[0]} max={R.a[1]} step={R.a[2]} onChange={setAUm} format={(v) => `${v.toFixed(mode === "grating" ? 1 : 0)} µm`} />
          {mode === "grating" && <Slider label="Slits N" value={N} min={2} max={40} step={1} onChange={setN} />}
          <Slider label="Screen L" value={L} min={0.5} max={3} step={0.1} onChange={setL} format={(v) => `${v.toFixed(1)} m`} />
        </>
      }
      caption={
        <div className="space-y-1 text-sm">
          <p>
            <Tex
              tex={
                mode === "double"
                  ? `I = I_0\\cos^2\\!\\Big(\\frac{\\pi d\\sin\\theta}{\\lambda}\\Big)\\,\\mathrm{sinc}^2\\!\\Big(\\frac{\\pi a\\sin\\theta}{\\lambda}\\Big)`
                  : mode === "single"
                    ? `I = I_0\\,\\mathrm{sinc}^2\\!\\Big(\\frac{\\pi a\\sin\\theta}{\\lambda}\\Big)`
                    : `I = I_0\\Big(\\frac{\\sin N\\alpha}{N\\sin\\alpha}\\Big)^2\\mathrm{sinc}^2\\beta,\\ \\alpha = \\frac{\\pi d\\sin\\theta}{\\lambda}`
              }
            />
          </p>
          <p>
            <Tex tex={readout} />
          </p>
          {mode !== "single" && aUm > dUm && <p className="text-muted">Slit width is capped at the separation (a ≤ d).</p>}
          <p className="text-muted">
            {mode === "double" &&
              "Make λ longer (redder) or d smaller: the fringes spread out, Δy = λL/d. Widen the slits and the sinc² envelope (dashed) shrinks, so fewer bright fringes fit under it; when an envelope zero lands on a bright fringe that order goes missing."}
            {mode === "single" &&
              "Narrow the slit and the central bright band gets wider: dark fringes sit where a sin θ = mλ, and the side lobes are only a few percent as bright."}
            {mode === "grating" &&
              "Add slits: the principal maxima stay where d sin θ = mλ but get sharper and the light between them dies away (N − 1 zeros between neighbouring maxima). Red light is diffracted further than blue."}
          </p>
        </div>
      }
    >
      <svg viewBox={`0 0 ${W} ${PH + SCREEN_H + 14}`} className="w-full" role="img" aria-label={`Intensity on the screen versus position for ${mode} slit, wavelength ${nm} nanometres`}>
        {/* screen strip */}
        <rect x={0} y={0} width={W} height={SCREEN_H} fill="#000" />
        {cols.map((I, i) => (
          <rect key={i} x={(i * W) / cols.length} y={0} width={W / cols.length + 0.5} height={SCREEN_H} fill={color} opacity={Math.pow(I, 0.6)} />
        ))}
        <text x={4} y={SCREEN_H + 11} fontSize={9} fill="currentColor" className="text-muted">screen ({nm} nm)</text>

        <g transform={`translate(0, ${SCREEN_H + 14})`}>
          <line x1={0} y1={PH - PB} x2={W} y2={PH - PB} stroke="currentColor" className="text-muted" strokeWidth={1} />
          <line x1={W / 2} y1={PT} x2={W / 2} y2={PH - PB} stroke="currentColor" className="text-muted" strokeWidth={1} opacity={0.3} />
          {mode !== "single" && (
            <polyline
              points={Array.from({ length: 241 }, (_, i) => {
                const y = -Y + (2 * Y * i) / 240;
                const I = slitIntensity("single", p, sinThetaOnScreen(y, L));
                return `${xOf(y).toFixed(1)},${(PT + (1 - I) * (PH - PT - PB)).toFixed(1)}`;
              }).join(" ")}
              fill="none"
              stroke="currentColor"
              className="text-muted"
              strokeWidth={1}
              strokeDasharray="3 3"
            />
          )}
          <polyline points={pts} fill="none" stroke={color} strokeWidth={1.6} />
          {showTicks && visibleMarkers.map((m) => (
            <g key={m.m}>
              <line x1={xOf(m.y)} y1={PH - PB} x2={xOf(m.y)} y2={PH - PB + 4} stroke="currentColor" />
              {(sparse || m.m % 5 === 0) && (
                <text x={xOf(m.y)} y={PH - PB + 13} fontSize={8} textAnchor="middle" fill="currentColor" className="text-muted">
                  {m.m}
                </text>
              )}
            </g>
          ))}
          <text x={W - 4} y={PT + 8} fontSize={9} textAnchor="end" fill="currentColor" className="text-muted">
            {showTicks ? (mode === "single" ? "ticks: dark fringes m · " : "ticks: bright fringes m · ") : ""}edge y = ±{fmtLen(Y)}
          </text>
        </g>
      </svg>
    </WidgetFrame>
  );
}
