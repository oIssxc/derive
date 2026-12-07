import { useMemo, useState } from "react";
import { Coordinates, Line, Mafs, Plot, Point } from "mafs";
import { Tex } from "@/components/math/Tex";
import { Segmented, Slider, WidgetFrame } from "./WidgetFrame";
import { coefficients, partialSum, peak, powerFraction, target, thd, type FourierWave } from "./fourier";

const LABELS: Record<FourierWave, string> = {
  square: "Square",
  sawtooth: "Sawtooth",
  triangle: "Triangle",
};

const SERIES_TEX: Record<FourierWave, string> = {
  square: "\\frac4\\pi\\sum_{n\\ \\text{odd}}\\frac{\\sin nx}{n}",
  sawtooth: "\\frac2\\pi\\sum_{n=1}^{\\infty}\\frac{(-1)^{n+1}\\sin nx}{n}",
  triangle: "\\frac{8}{\\pi^2}\\sum_{n\\ \\text{odd}}\\frac{\\cos nx}{n^2}",
};

const SPECTRUM_MAX = 25;

/** Partial sums of three classic Fourier series, with the Gibbs overshoot, the line spectrum and Parseval's power count. */
export default function FourierSeriesBuilder({ wave: w0 = "square" as FourierWave, n: n0 = 5 }: { wave?: FourierWave; n?: number }) {
  const [w, setW] = useState<FourierWave>(w0);
  const [N, setN] = useState(n0);

  const top = useMemo(() => peak(w, N, 3000), [w, N]);
  const power = useMemo(() => powerFraction(w, N), [w, N]);
  const spectrum = useMemo(
    () =>
      Array.from({ length: SPECTRUM_MAX }, (_, i) => {
        const { a, b } = coefficients(w, i + 1);
        return Math.hypot(a, b);
      }),
    [w],
  );

  const jumpy = w !== "triangle";

  return (
    <WidgetFrame
      title="Building a wave from harmonics"
      controls={
        <>
          <Segmented label="Waveform" value={w} onChange={setW} options={(Object.keys(LABELS) as FourierWave[]).map((v) => ({ value: v, label: LABELS[v] }))} />
          <Slider label="Harmonics N" value={N} min={1} max={60} step={1} onChange={setN} />
        </>
      }
      caption={
        <div className="space-y-1 text-sm">
          <p>
            <Tex tex={`f(x) = ${SERIES_TEX[w]}, \\qquad S_{${N}}(x) = \\text{sum of the terms with } n \\le ${N}`} />
          </p>
          <p>
            <Tex
              tex={`\\max S_{${N}} \\approx ${top.toFixed(4)}${jumpy ? `\\ (\\text{overshoot } ${(((top - 1) / 2) * 100).toFixed(2)}\\%\\text{ of the jump})` : ""},\\qquad \\text{power in } n \\le ${N}: ${(power * 100).toFixed(2)}\\%,\\qquad \\text{THD} = ${(thd(w) * 100).toFixed(1)}\\%`}
            />
          </p>
          <p className="text-muted">
            Dashed: the target wave. Solid: the partial sum <Tex tex="S_N" />. Bottom: the amplitude of each harmonic (orange ones are
            included). {jumpy
              ? "Near a jump the partial sum overshoots by about 9% of the jump size no matter how large N gets; the wiggle only gets narrower. That is the Gibbs phenomenon. At the jump itself every partial sum passes through the midpoint."
              : "The triangle wave is continuous, so its coefficients fall like 1/n² and a handful of harmonics already looks perfect: no Gibbs overshoot."}
          </p>
        </div>
      }
    >
      <Mafs height={250} viewBox={{ x: [-2 * Math.PI, 2 * Math.PI], y: [-1.45, 1.45], padding: 0 }} preserveAspectRatio={false} pan={false}>
        <Coordinates.Cartesian subdivisions={false} xAxis={{ lines: Math.PI / 2, labels: (x) => piLabel(x) }} yAxis={{ lines: 0.5 }} />
        <Plot.OfX y={(x) => target(w, x)} color="#9a9a9a" style="dashed" weight={1.5} minSamplingDepth={10} />
        <Plot.OfX y={(x) => partialSum(w, N, x)} color="var(--accent)" weight={2.5} minSamplingDepth={11} />
      </Mafs>
      <div className="mt-2">
        <Mafs height={110} viewBox={{ x: [0, SPECTRUM_MAX + 1], y: [-0.05, 1.35], padding: 0 }} preserveAspectRatio={false} pan={false}>
          <Coordinates.Cartesian subdivisions={false} xAxis={{ lines: 5 }} yAxis={false} />
          {spectrum.map((c, i) =>
            c > 1e-12 ? (
              <g key={i}>
                <Line.Segment point1={[i + 1, 0]} point2={[i + 1, c]} color={i + 1 <= N ? "#FFB36B" : "#555"} weight={2} />
                <Point x={i + 1} y={c} color={i + 1 <= N ? "#FFB36B" : "#555"} />
              </g>
            ) : null,
          )}
        </Mafs>
      </div>
    </WidgetFrame>
  );
}

function piLabel(x: number): string {
  const k = Math.round((2 * x) / Math.PI);
  if (k === 0) return "0";
  if (k % 2 === 0) {
    const m = k / 2;
    return m === 1 ? "π" : m === -1 ? "−π" : `${m}π`;
  }
  return `${k}π/2`;
}
