import { useMemo, useState } from "react";
import { Coordinates, Line, Mafs, Plot, Point, Polygon } from "mafs";
import { Tex } from "@/components/math/Tex";
import { Segmented, Slider, WidgetFrame } from "./WidgetFrame";
import { aliasOf, reconstructed, sampleCos } from "./sampling";

const f1 = (x: number) => (Math.abs(x) < 5e-3 ? "0" : x.toFixed(1));

type Show = "both" | "time" | "spectrum";

/**
 * A sinusoid cos(2π f t + φ) sampled at rate fs. Shows the samples, the bandlimited reconstruction
 * (the alias the ideal low-pass produces), and the spectrum with its images at ±f + k fs.
 */
export default function AliasingDemo({
  f: f0 = 7,
  fs: fs0 = 10,
  phase: phase0 = 0,
}: {
  f?: number;
  fs?: number;
  phase?: number;
}) {
  const [f, setF] = useState(f0);
  const [fs, setFs] = useState(fs0);
  const [phi, setPhi] = useState(phase0);
  const [show, setShow] = useState<Show>("both");

  const info = aliasOf(f, fs);
  const samples = useMemo(() => sampleCos(f, fs, phi, 1), [f, fs, phi]);
  const rec = useMemo(() => reconstructed(f, fs, phi), [f, fs, phi]);
  const ok = f < fs / 2 - 1e-9;
  const edge = Math.abs(f - fs / 2) < 1e-9;
  const FMAX = 70;
  const images: { x: number; main: boolean }[] = [];
  for (let k = -8; k <= 8; k++) {
    for (const s of [f, -f]) {
      const x = s + k * fs;
      if (Math.abs(x) <= FMAX) images.push({ x, main: k === 0 });
    }
  }

  const status = ok ? (
    <span className="font-semibold text-[#5FF4D0]">no aliasing: fs &gt; 2f</span>
  ) : edge ? (
    <span className="font-semibold text-[#FFD38C]">exactly at Nyquist: ambiguous (amplitude depends on phase)</span>
  ) : (
    <span className="font-semibold text-[#FF8C8C]">aliased: the samples look like a slower sinusoid</span>
  );

  return (
    <WidgetFrame
      title="Sampling and aliasing"
      controls={
        <>
          <Slider label={<Tex tex="f \text{ (Hz)}" />} value={f} min={0} max={30} step={0.5} onChange={setF} format={f1} />
          <Slider label={<Tex tex="f_s \text{ (Hz)}" />} value={fs} min={2} max={60} step={0.5} onChange={setFs} format={f1} />
          <Slider label={<Tex tex="\varphi \text{ (rad)}" />} value={phi} min={-3.1} max={3.1} step={0.1} onChange={setPhi} format={(x) => x.toFixed(1)} />
          <Segmented
            label="Show"
            value={show}
            onChange={setShow}
            options={[
              { value: "both", label: "Both" },
              { value: "time", label: "Time" },
              { value: "spectrum", label: "Spectrum" },
            ]}
          />
        </>
      }
      caption={
        <div className="space-y-1 text-sm">
          <p>
            <Tex tex={`x(t) = \\cos(2\\pi\\,${f1(f)}\\,t ${phi < 0 ? "-" : "+"} ${Math.abs(phi).toFixed(1)}),\\quad f_s = ${f1(fs)},\\quad f_s/2 = ${f1(fs / 2)}`} />
          </p>
          <p>
            <Tex tex={`f_{\\text{alias}} = \\lvert f - k f_s\\rvert = \\lvert ${f1(f)} - ${info.k}\\cdot ${f1(fs)}\\rvert = ${f1(info.apparent)}\\ \\text{Hz}`} />
            {info.signed < -1e-9 && !edge && <span className="ml-2 text-muted">(the image is negative, so the phase flips sign)</span>}
            <span className="ml-2">{status}</span>
          </p>
          <p className="text-muted">
            Top: the faint curve is the true signal, the dots are the samples, and the bold curve is what an ideal
            reconstruction filter (cutoff <Tex tex="f_s/2" />) rebuilds from those dots. Bottom: the spectrum of the sampled
            signal. Sampling copies the two lines at <Tex tex="\pm f" /> to every multiple of <Tex tex="f_s" />; the shaded band
            is what the reconstruction filter keeps. Raise <Tex tex="f" /> past <Tex tex="f_s/2" /> and watch an image slide into
            the band from the other side.
          </p>
        </div>
      }
    >
      <div className="grid gap-3">
        {show !== "spectrum" && (
          <Mafs height={230} viewBox={{ x: [0, 1], y: [-1.4, 1.4], padding: 0 }} preserveAspectRatio={false} pan={false}>
            <Coordinates.Cartesian subdivisions={false} xAxis={{ lines: 0.1 }} yAxis={{ lines: 0.5 }} />
            <Plot.OfX y={(t) => Math.cos(2 * Math.PI * f * t + phi)} domain={[0, 1]} color="#9A9A9A" opacity={0.45} minSamplingDepth={10} />
            <Plot.OfX y={rec} domain={[0, 1]} color={ok ? "#5FF4D0" : "#FF8C8C"} weight={2.5} minSamplingDepth={10} />
            {samples.map((s, i) => (
              <g key={i}>
                <Line.Segment point1={[s.t, 0]} point2={[s.t, s.v]} color="var(--accent)" opacity={0.6} />
                <Point x={s.t} y={s.v} color="var(--accent)" />
              </g>
            ))}
          </Mafs>
        )}
        {show !== "time" && (
          <Mafs height={170} viewBox={{ x: [-FMAX, FMAX], y: [-0.2, 1.3], padding: 0 }} preserveAspectRatio={false} pan={false}>
            <Polygon
              points={[
                [-fs / 2, -1],
                [fs / 2, -1],
                [fs / 2, 3],
                [-fs / 2, 3],
              ]}
              color="#5FF4D0"
              fillOpacity={0.08}
              strokeOpacity={0}
            />
            <Coordinates.Cartesian subdivisions={false} xAxis={{ lines: 10 }} yAxis={false} />
            {images.map((im, i) => (
              <g key={i}>
                <Line.Segment point1={[im.x, 0]} point2={[im.x, 1]} color={im.main ? "var(--accent)" : "#9A9A9A"} weight={im.main ? 3 : 2} />
                <Point x={im.x} y={1} color={im.main ? "var(--accent)" : Math.abs(im.x) < fs / 2 + 1e-9 ? "#FF8C8C" : "#9A9A9A"} />
              </g>
            ))}
          </Mafs>
        )}
      </div>
    </WidgetFrame>
  );
}
