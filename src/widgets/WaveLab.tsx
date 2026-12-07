import { useEffect, useState } from "react";
import { Coordinates, Line, Mafs, Plot, Point, Text } from "mafs";
import { Pause, Play, RotateCcw } from "lucide-react";
import { Tex } from "@/components/math/Tex";
import { Segmented, Slider, WidgetFrame } from "./WidgetFrame";
import {
  angularFrequency,
  beatEnvelope,
  beatFrequency,
  harmonicFrequency,
  standingAntinodes,
  standingNodes,
  standingWave,
  travelingWave,
  waveNumber,
  waveSpeed,
} from "./waves";

type Mode = "traveling" | "standing" | "superposition";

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
const XLEN = 8; // metres of string shown (traveling)
const SL = 2; // standing-wave string length (m)
const SUPW = 4; // seconds shown in superposition
const PARTICLE_X = 2; // marked particle position (m)

/** Waves on a string: traveling, standing (harmonics) and superposition (beats). */
export default function WaveLab({ mode: mode0 = "traveling" }: { mode?: Mode }) {
  const [mode, setMode] = useState<Mode>(mode0);
  const [A, setA] = useState(0.6);
  const [lambda, setLambda] = useState(3);
  const [f, setF] = useState(0.5);
  const [n, setN] = useState(3);
  const [vStr, setVStr] = useState(40);
  const [f1, setF1] = useState(2);
  const [f2, setF2] = useState(2.4);
  const [phiDeg, setPhiDeg] = useState(0);
  const { t, setT, playing, setPlaying } = useClock();

  // Traveling
  const y = travelingWave(A, lambda, f);
  const v = waveSpeed(f, lambda);
  const k = waveNumber(lambda);
  const w = angularFrequency(f);
  // A crest sits where kx − ωt = π/2 (mod 2π): follow one and jump back a whole number of wavelengths when it leaves the view.
  const crestX = (lambda / 4 + v * t) % (Math.max(1, Math.floor(XLEN / lambda)) * lambda);
  const particleY = y(PARTICLE_X, t);

  // Standing: real frequencies for the readout, slowed-down motion for the picture (f_display = 0.4n Hz).
  const fn = harmonicFrequency(n, vStr, SL);
  const lamN = (2 * SL) / n;
  const ys = standingWave(0.5, n, SL, 0.8 * SL);
  const nodes = standingNodes(n, SL);
  const antinodes = standingAntinodes(n, SL);

  // Superposition, scrolling time window [t, t + SUPW].
  const phi = (phiDeg * Math.PI) / 180;
  const fb = beatFrequency(f1, f2);
  const env = beatEnvelope(0.5, f1, f2, phi);
  const y1 = (s: number) => 0.5 * Math.sin(2 * Math.PI * f1 * (s + t));
  const y2 = (s: number) => 0.5 * Math.sin(2 * Math.PI * f2 * (s + t) + phi);
  const showBeats = fb > 0 && fb < 0.35 * Math.min(f1, f2);

  return (
    <WidgetFrame
      title={mode === "traveling" ? "Traveling wave" : mode === "standing" ? "Standing waves on a string" : "Superposition and beats"}
      controls={
        <>
          <Segmented
            label="Mode"
            value={mode}
            onChange={(m) => {
              setMode(m);
              setT(0);
            }}
            options={[
              { value: "traveling", label: "Traveling" },
              { value: "standing", label: "Standing" },
              { value: "superposition", label: "Superposition" },
            ]}
          />
          <div className="flex flex-wrap gap-2">
            <button type="button" className={btn} onClick={() => setPlaying(!playing)} aria-pressed={playing}>
              {playing ? <Pause className="size-3.5" /> : <Play className="size-3.5" />} {playing ? "Pause" : "Play"}
            </button>
            <button type="button" className={btn} onClick={() => setT(0)}>
              <RotateCcw className="size-3.5" /> Reset t = 0
            </button>
          </div>
          {mode === "traveling" && (
            <>
              <Slider label="Amplitude A" value={A} min={0.1} max={1} step={0.05} onChange={setA} format={(x) => `${x.toFixed(2)} m`} />
              <Slider label="Wavelength λ" value={lambda} min={0.5} max={6} step={0.1} onChange={setLambda} format={(x) => `${x.toFixed(1)} m`} />
              <Slider label="Frequency f" value={f} min={0.1} max={2} step={0.05} onChange={setF} format={(x) => `${x.toFixed(2)} Hz`} />
            </>
          )}
          {mode === "standing" && (
            <>
              <Slider label="Harmonic n" value={n} min={1} max={8} step={1} onChange={setN} />
              <Slider label="Wave speed v" value={vStr} min={10} max={200} step={5} onChange={setVStr} format={(x) => `${x} m/s`} />
            </>
          )}
          {mode === "superposition" && (
            <>
              <Slider label="f₁" value={f1} min={0.5} max={5} step={0.05} onChange={setF1} format={(x) => `${x.toFixed(2)} Hz`} />
              <Slider label="f₂" value={f2} min={0.5} max={5} step={0.05} onChange={setF2} format={(x) => `${x.toFixed(2)} Hz`} />
              <Slider label="Phase φ of wave 2" value={phiDeg} min={0} max={360} step={5} onChange={setPhiDeg} format={(x) => `${x}°`} />
            </>
          )}
        </>
      }
      caption={
        <div className="space-y-1 text-sm">
          {mode === "traveling" && (
            <>
              <p>
                <Tex tex={`y = ${A.toFixed(2)}\\sin(${k.toFixed(2)}x - ${w.toFixed(2)}t),\\quad v = f\\lambda = ${v.toFixed(2)}\\ \\text{m/s},\\quad k = \\tfrac{2\\pi}{\\lambda} = ${k.toFixed(2)}\\ \\text{rad/m},\\quad \\omega = 2\\pi f = ${w.toFixed(2)}\\ \\text{rad/s},\\quad T = ${(1 / f).toFixed(2)}\\ \\text{s}`} />
              </p>
              <p className="text-muted">
                Watch the white particle at x = {PARTICLE_X} m: it only moves up and down, while the orange crest marker travels right at v = fλ. The wave carries the shape, not the string. Doubling f at fixed λ doubles the speed.
              </p>
            </>
          )}
          {mode === "standing" && (
            <>
              <p>
                <Tex tex={`f_n = \\frac{nv}{2L} = \\frac{${n}\\cdot ${vStr}}{2\\cdot ${SL}} = ${fn.toFixed(1)}\\ \\text{Hz},\\quad \\lambda_n = \\frac{2L}{n} = ${lamN.toFixed(3)}\\ \\text{m},\\quad ${n + 1}\\ \\text{nodes},\\ ${n}\\ \\text{antinodes}`} />
              </p>
              <p className="text-muted">
                Step through n: only whole numbers of half-wavelengths fit between the fixed ends, so the allowed frequencies are multiples of f₁ = v/2L. Nodes (open circles, N) never move; antinodes (A) swing the most. The animation is slowed down; the readout is the real frequency.
              </p>
            </>
          )}
          {mode === "superposition" && (
            <>
              <p>
                <Tex tex={`y = y_1 + y_2,\\quad f_{\\text{beat}} = |f_1 - f_2| = ${fb.toFixed(2)}\\ \\text{Hz}${fb > 0 ? `,\\quad T_{\\text{beat}} = ${(1 / fb).toFixed(2)}\\ \\text{s}` : ""}`} />
              </p>
              <p className="text-muted">
                Set f₁ and f₂ close together: the sum (thick) swells and fades at the beat frequency inside the dashed envelope. With equal frequencies, the phase φ decides between reinforcement (0°) and cancellation (180°).
              </p>
            </>
          )}
        </div>
      }
    >
      {mode === "traveling" && (
        <Mafs height={230} viewBox={{ x: [0, XLEN], y: [-1.2, 1.2], padding: 0 }} preserveAspectRatio={false} pan={false}>
          <Coordinates.Cartesian subdivisions={false} xAxis={{ lines: 1, labels: (x) => `${x} m` }} yAxis={{ lines: 0.5, labels: (x) => x.toFixed(1) }} />
          <Plot.OfX y={(x) => y(x, t)} domain={[0, XLEN]} color="var(--accent)" weight={3} />
          <Line.Segment point1={[PARTICLE_X, -A]} point2={[PARTICLE_X, A]} color="#F0F0F0" opacity={0.35} style="dashed" />
          <Point x={PARTICLE_X} y={particleY} color="#F0F0F0" />
          <Point x={crestX} y={A} color="#FFB36B" />
          <Text x={crestX} y={A + 0.17} size={12} color="#FFB36B">
            crest →
          </Text>
        </Mafs>
      )}
      {mode === "standing" && (
        <Mafs height={230} viewBox={{ x: [-0.1, SL + 0.1], y: [-1.25, 1.25], padding: 0 }} preserveAspectRatio={false} pan={false}>
          <Coordinates.Cartesian subdivisions={false} xAxis={{ lines: 0.5, labels: (x) => `${x} m` }} yAxis={false} />
          <Plot.OfX y={(x) => Math.abs(ys(x, 0))} domain={[0, SL]} color="#9A9A9A" style="dashed" weight={1.5} />
          <Plot.OfX y={(x) => -Math.abs(ys(x, 0))} domain={[0, SL]} color="#9A9A9A" style="dashed" weight={1.5} />
          <Plot.OfX y={(x) => ys(x, t)} domain={[0, SL]} color="var(--accent)" weight={3} />
          {nodes.map((x) => (
            <g key={`n${x}`}>
              <Point x={x} y={0} color="#7ED6FF" svgCircleProps={{ fill: "none", strokeWidth: 2.5, stroke: "#7ED6FF" }} />
              <Text x={x} y={-0.22} size={12} color="#7ED6FF">
                N
              </Text>
            </g>
          ))}
          {antinodes.map((x) => (
            <Text key={`a${x}`} x={x} y={1.12} size={12} color="#FFB36B">
              A
            </Text>
          ))}
        </Mafs>
      )}
      {mode === "superposition" && (
        <>
          <p className="mb-1 text-xs text-muted">Displacement at one point vs time (scrolling {SUPW} s window): thin = y₁ and y₂, thick = sum</p>
          <Mafs height={230} viewBox={{ x: [0, SUPW], y: [-1.15, 1.15], padding: 0 }} preserveAspectRatio={false} pan={false}>
            <Coordinates.Cartesian subdivisions={false} xAxis={{ lines: 1, labels: (x) => `+${x}s` }} yAxis={{ lines: 0.5, labels: (x) => x.toFixed(1) }} />
            <Plot.OfX y={y1} domain={[0, SUPW]} color="#7ED6FF" weight={1.2} opacity={0.7} />
            <Plot.OfX y={y2} domain={[0, SUPW]} color="#C9A0FF" weight={1.2} opacity={0.7} style="dashed" />
            {showBeats && (
              <>
                <Plot.OfX y={(s) => env(s + t)} domain={[0, SUPW]} color="#9A9A9A" style="dashed" weight={1.5} />
                <Plot.OfX y={(s) => -env(s + t)} domain={[0, SUPW]} color="#9A9A9A" style="dashed" weight={1.5} />
              </>
            )}
            <Plot.OfX y={(s) => y1(s) + y2(s)} domain={[0, SUPW]} color="var(--accent)" weight={3} />
          </Mafs>
        </>
      )}
    </WidgetFrame>
  );
}
