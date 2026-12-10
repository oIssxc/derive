import { useEffect, useState } from "react";
import { Pause, Play } from "lucide-react";
import { Tex } from "@/components/math/Tex";
import { Slider, WidgetFrame } from "./WidgetFrame";
import { C_LIGHT, emBand, emIntensity, magneticAmplitude, wavelength } from "./optics";

function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

/** Phase clock (in display seconds) driven by requestAnimationFrame; starts paused under reduced motion. */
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
  return { t, playing, setPlaying };
}

const btn = "inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line px-2.5 py-1 text-xs text-ink hover:border-[var(--accent)]";
const E_COLOR = "#FFB36B";
const B_COLOR = "#7ED6FF";

// Picture geometry: x runs right, y (E) up, z (B) out of the page drawn toward the lower left.
const W = 360;
const H = 230;
const OX = 40;
const OY = 115;
const LEN = 300; // px of x axis = two wavelengths
const ZX = -0.55;
const ZY = 0.4;
const AMP_MAX = 70; // px at the largest E0
const DISPLAY_HZ = 0.6; // displayed oscillation rate

const E0_MAX = 1000;

function proj(x: number, y: number, z: number): [number, number] {
  return [OX + x + ZX * z, OY - y + ZY * z];
}

function fmtSI(v: number, unit: string): string {
  const prefixes: [number, string][] = [
    [1e15, "P"], [1e12, "T"], [1e9, "G"], [1e6, "M"], [1e3, "k"], [1, ""], [1e-3, "m"], [1e-6, "µ"], [1e-9, "n"], [1e-12, "p"],
  ];
  for (const [s, p] of prefixes) {
    if (Math.abs(v) >= s * 0.9999) return `${(v / s).toPrecision(3)} ${p}${unit}`;
  }
  return `${v.toExponential(2)} ${unit}`;
}

function texSci(v: number, digits = 3): string {
  const e = Math.floor(Math.log10(Math.abs(v)));
  const m = v / 10 ** e;
  return e === 0 ? m.toFixed(digits - 1) : `${m.toFixed(digits - 1)}\\times 10^{${e}}`;
}

const BAND_NAMES: Record<string, string> = {
  radio: "radio",
  microwave: "microwave",
  infrared: "infrared (IR)",
  visible: "visible light",
  ultraviolet: "ultraviolet (UV)",
  "X-ray": "X-ray",
};

/** Plane electromagnetic wave: E along y, B along z, in phase, moving along +x with E = cB. */
export default function EMWave() {
  const [logF, setLogF] = useState(14.74); // ≈ 550 THz, green light
  const [E0, setE0] = useState(600);
  const { t, playing, setPlaying } = useClock();

  const f = 10 ** logF;
  const lambda = wavelength(f);
  const band = emBand(lambda);
  const B0 = magneticAmplitude(E0);
  const I = emIntensity(E0);

  const amp = (E0 / E0_MAX) * AMP_MAX;
  const phase0 = 2 * Math.PI * DISPLAY_HZ * t;
  const kpx = (2 * Math.PI) / (LEN / 2);
  const field = (x: number) => amp * Math.cos(kpx * x - phase0);

  const samples = 120;
  const ePts: string[] = [];
  const bPts: string[] = [];
  for (let i = 0; i <= samples; i++) {
    const x = (i / samples) * LEN;
    const v = field(x);
    ePts.push(proj(x, v, 0).join(","));
    bPts.push(proj(x, 0, v).join(","));
  }
  const arrows = Array.from({ length: 25 }, (_, i) => (i / 24) * LEN);

  const [ax0x, ax0y] = proj(0, 0, 0);
  const [ax1x, ax1y] = proj(LEN + 12, 0, 0);
  const [yTopX, yTopY] = proj(0, AMP_MAX + 10, 0);
  const [zEndX, zEndY] = proj(0, 0, AMP_MAX + 10);
  const [lamAx, lamAy] = proj(0, -AMP_MAX - 12, 0);
  const [lamBx] = proj(LEN / 2, 0, 0);

  return (
    <WidgetFrame
      title="Electromagnetic wave"
      controls={
        <>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={btn} onClick={() => setPlaying(!playing)} aria-pressed={playing}>
              {playing ? <Pause className="size-3.5" /> : <Play className="size-3.5" />} {playing ? "Pause" : "Play"}
            </button>
          </div>
          <Slider label="Frequency f" value={logF} min={6} max={16.5} step={0.02} onChange={setLogF} format={() => fmtSI(f, "Hz")} />
          <Slider label="Amplitude E₀" value={E0} min={10} max={E0_MAX} step={10} onChange={setE0} format={(v) => `${v} V/m`} />
        </>
      }
      caption={
        <div className="space-y-1 text-sm">
          <p>
            <Tex tex={`\\lambda = \\frac{c}{f} = \\text{${fmtSI(lambda, "m")}}\\quad(\\text{${BAND_NAMES[band] ?? band}})`} />
          </p>
          <p>
            <Tex tex={`B_0 = \\frac{E_0}{c} = ${texSci(B0)}\\ \\text{T}\\qquad I = \\frac{E_0^2}{2\\mu_0 c} = \\tfrac12 c\\varepsilon_0 E_0^2 = ${I < 1000 ? I.toFixed(1) : texSci(I)}\\ \\text{W/m}^2`} />
          </p>
          <p className="text-muted">
            Sweep the frequency from radio to UV: only the wavelength (and band) changes, while the picture always shows two wavelengths and runs slowed down. E (orange, vertical) and B (blue, toward you) peak together, are perpendicular to each other and to the motion, and B is tiny because B = E/c. Doubling E₀ quadruples the intensity.
          </p>
        </div>
      }
    >
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full rounded-lg bg-[color-mix(in_oklab,var(--accent)_4%,transparent)]"
        role="img"
        aria-label={`Plane EM wave travelling to the right; electric field vertical, magnetic field out of the page, in phase. Wavelength ${fmtSI(lambda, "m")}, ${band}.`}
      >
        <defs>
          <marker id="emw-e" viewBox="0 0 6 6" refX="5" refY="3" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
            <path d="M0,0 L6,3 L0,6 z" fill={E_COLOR} />
          </marker>
          <marker id="emw-b" viewBox="0 0 6 6" refX="5" refY="3" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
            <path d="M0,0 L6,3 L0,6 z" fill={B_COLOR} />
          </marker>
          <marker id="emw-ax" viewBox="0 0 6 6" refX="5" refY="3" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M0,0 L6,3 L0,6 z" fill="currentColor" />
          </marker>
        </defs>
        {/* axes */}
        <g className="text-muted" stroke="currentColor" strokeWidth={1} opacity={0.7}>
          <line x1={ax0x} y1={ax0y} x2={ax1x} y2={ax1y} markerEnd="url(#emw-ax)" />
          <line x1={ax0x} y1={ax0y} x2={yTopX} y2={yTopY} strokeDasharray="3 3" />
          <line x1={ax0x} y1={ax0y} x2={zEndX} y2={zEndY} strokeDasharray="3 3" />
        </g>
        <text x={ax1x + 2} y={ax1y - 6} fontSize={10} fill="currentColor" className="text-muted">x (travel, c)</text>
        <text x={yTopX + 4} y={yTopY + 4} fontSize={10} fill={E_COLOR}>y: E</text>
        <text x={zEndX - 4} y={zEndY + 12} fontSize={10} fill={B_COLOR} textAnchor="middle">z: B</text>

        {/* B field (horizontal plane) drawn first so E sits in front */}
        <g stroke={B_COLOR} strokeWidth={1.3}>
          {arrows.map((x) => {
            const v = field(x);
            if (Math.abs(v) < 3) return null;
            const [x0, y0] = proj(x, 0, 0);
            const [x1, y1] = proj(x, 0, v);
            return <line key={`b${x}`} x1={x0} y1={y0} x2={x1} y2={y1} markerEnd="url(#emw-b)" />;
          })}
        </g>
        <polyline points={bPts.join(" ")} fill="none" stroke={B_COLOR} strokeWidth={2} strokeDasharray="5 3" />

        <g stroke={E_COLOR} strokeWidth={1.3}>
          {arrows.map((x) => {
            const v = field(x);
            if (Math.abs(v) < 3) return null;
            const [x0, y0] = proj(x, 0, 0);
            const [x1, y1] = proj(x, v, 0);
            return <line key={`e${x}`} x1={x0} y1={y0} x2={x1} y2={y1} markerEnd="url(#emw-e)" />;
          })}
        </g>
        <polyline points={ePts.join(" ")} fill="none" stroke={E_COLOR} strokeWidth={2.2} />

        {/* one-wavelength bracket */}
        <g stroke="currentColor" className="text-muted" strokeWidth={1}>
          <line x1={lamAx} y1={lamAy} x2={lamBx} y2={lamAy} markerStart="url(#emw-ax)" markerEnd="url(#emw-ax)" />
        </g>
        <text x={(lamAx + lamBx) / 2} y={lamAy + 12} fontSize={10} textAnchor="middle" fill="currentColor" className="text-muted">
          λ = {fmtSI(lambda, "m")}
        </text>
        <text x={W - 6} y={14} fontSize={10} textAnchor="end" fill="currentColor" className="text-muted">
          {BAND_NAMES[band] ?? band} · B drawn as cB · slowed ×{powTen(f / DISPLAY_HZ)}
        </text>
      </svg>
      <p className="mt-1 text-xs text-muted">
        c = {C_LIGHT.toLocaleString("en-US")} m/s. The animation is slowed so you can see it; real fields oscillate {fmtSI(f, "Hz")}.
      </p>
    </WidgetFrame>
  );
}

function powTen(v: number): string {
  const e = Math.floor(Math.log10(v));
  return `10^${e}`.replace(/\^(-?\d+)/, (_, d: string) => d.split("").map((ch) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[Number(ch)] ?? "⁻").join(""));
}
