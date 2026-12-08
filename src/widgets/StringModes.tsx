import { useEffect, useMemo, useState } from "react";
import { Coordinates, Line, Mafs, Plot, Point } from "mafs";
import { Tex } from "@/components/math/Tex";
import { Segmented, Slider, WidgetFrame } from "./WidgetFrame";
import { dalembert, pluck, strike, waveModes } from "./pdemodes";

type Start = "pluck" | "strike";

const N = 80;
const SHOWN = 12;

/**
 * A vibrating string 0 <= x <= 1 with fixed ends, u_tt = u_xx (time is τ = ct/L; one period is τ = 2).
 * Plucked (triangle at x = p) or struck (velocity kick near x = p). Shows the mode sum, the two d'Alembert
 * traveling halves for a pluck, and the mode amplitudes, so learners see that the pluck point sets the harmonics.
 */
export default function StringModes({ start: s0 = "pluck" as Start, p: p0 = 0.5 }: { start?: Start; p?: number }) {
  const [start, setStart] = useState<Start>(s0);
  const [p, setP] = useState(p0);
  const [tau, setTau] = useState(0);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    const step = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setTau((t) => (t + dt * 0.25) % 2);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  const f = useMemo(() => (start === "pluck" ? pluck(p, 1) : () => 0), [start, p]);
  const g = useMemo(() => (start === "strike" ? strike(p, 0.1, 6) : () => 0), [start, p]);
  const w = useMemo(() => waveModes(f, g, N), [f, g]);
  const big = Math.max(1e-9, ...w.amps.slice(1, SHOWN + 1));
  const Y = start === "pluck" ? 1.15 : Math.max(0.2, 1.15 * Math.max(...Array.from({ length: 41 }, (_, i) => Math.abs(w.u(i / 40, 0.5)))));

  return (
    <WidgetFrame
      title="Normal modes of a string"
      controls={
        <>
          <Segmented
            label="Start"
            value={start}
            onChange={setStart}
            options={[
              { value: "pluck", label: "Plucked (guitar)" },
              { value: "strike", label: "Struck (piano)" },
            ]}
          />
          <Slider label={<Tex tex="\text{point } p/L" />} value={p} min={0.05} max={0.95} step={0.01} onChange={setP} format={(v) => v.toFixed(2)} />
          <Slider label={<Tex tex="ct/L" />} value={tau} min={0} max={2} step={0.005} onChange={setTau} format={(v) => v.toFixed(3)} />
          <div className="flex items-center gap-2 text-sm">
            <span className="w-28 shrink-0 text-muted">Animation</span>
            <button
              type="button"
              onClick={() => setPlaying((v) => !v)}
              className="cursor-pointer rounded-lg border border-line px-2.5 py-1 text-xs text-muted hover:text-ink"
            >
              {playing ? "Pause" : "Play"}
            </button>
          </div>
        </>
      }
      caption={
        <div className="space-y-1 text-sm">
          <p>
            <Tex tex="u = \sum_{n \ge 1}\left(b_n\cos\frac{n\pi ct}{L} + B_n\sin\frac{n\pi ct}{L}\right)\sin\frac{n\pi x}{L},\qquad f_n = \frac{nc}{2L}" />
          </p>
          <p className="text-muted">
            Solid: the string. {start === "pluck" ? "Dashed: the two half-size copies of the starting triangle, one moving right and one moving left (d'Alembert); the string is their sum, so it moves as a flat-topped trapezoid. " : ""}
            Bars: the amplitude of each harmonic. Pluck or strike exactly at the middle and every even harmonic vanishes; move
            the point to <Tex tex="p = L/3" /> and the 3rd, 6th, 9th, … disappear, because a mode with a node at the striking
            point cannot be excited there. Plucked strings have amplitudes falling like <Tex tex="1/n^2" /> (mellow); a narrow
            hammer blow gives <Tex tex="1/n" /> (brighter). After <Tex tex="ct/L = 2" /> everything repeats exactly.
          </p>
        </div>
      }
    >
      <div className="grid gap-3 sm:grid-cols-[2fr_1fr]">
        <Mafs height={240} viewBox={{ x: [0, 1], y: [-Y, Y], padding: 0.04 }} preserveAspectRatio={false} pan={false}>
          <Coordinates.Cartesian subdivisions={false} xAxis={{ lines: 0.25 }} yAxis={false} />
          {start === "pluck" && (
            <>
              <Plot.OfX y={(x) => dalembert(f, x, tau).right} domain={[0, 1]} color="#FFB36B" style="dashed" opacity={0.7} weight={1.5} />
              <Plot.OfX y={(x) => dalembert(f, x, tau).left} domain={[0, 1]} color="#9A9A9A" style="dashed" opacity={0.7} weight={1.5} />
            </>
          )}
          <Plot.OfX y={(x) => w.u(x, tau)} domain={[0, 1]} color="var(--accent)" weight={3} minSamplingDepth={8} />
          <Point x={0} y={0} color="#F0F0F0" />
          <Point x={1} y={0} color="#F0F0F0" />
        </Mafs>
        <Mafs height={240} viewBox={{ x: [0, SHOWN + 1], y: [-0.03, 1.1], padding: 0 }} preserveAspectRatio={false} pan={false}>
          <Coordinates.Cartesian subdivisions={false} xAxis={{ lines: 2 }} yAxis={false} />
          {w.amps.slice(1, SHOWN + 1).map((c, i) => {
            const h = c / big;
            return h > 2e-3 ? (
              <g key={i}>
                <Line.Segment point1={[i + 1, 0]} point2={[i + 1, h]} color="#FFB36B" weight={3} />
                <Point x={i + 1} y={h} color="#FFB36B" />
              </g>
            ) : null;
          })}
        </Mafs>
      </div>
    </WidgetFrame>
  );
}
