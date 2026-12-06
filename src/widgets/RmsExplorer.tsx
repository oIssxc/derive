import { useMemo, useState } from "react";
import { Coordinates, Line, Mafs, Plot, Polygon } from "mafs";
import { Tex } from "@/components/math/Tex";
import { Segmented, Slider, WidgetFrame } from "./WidgetFrame";
import { exactRms, stats, waveform, type Wave } from "./rms";

const LABELS: Record<Wave, string> = {
  sine: "Sine",
  square: "Square",
  triangle: "Triangle",
  sawtooth: "Sawtooth",
  halfwave: "Half-wave rect.",
  fullwave: "Full-wave rect.",
  pwm: "PWM",
};

const EXACT_TEX: Record<Wave, string> = {
  sine: "\\tfrac{V_p}{\\sqrt2}",
  square: "V_p",
  triangle: "\\tfrac{V_p}{\\sqrt3}",
  sawtooth: "\\tfrac{V_p}{\\sqrt3}",
  halfwave: "\\tfrac{V_p}{2}",
  fullwave: "\\tfrac{V_p}{\\sqrt2}",
  pwm: "V_p\\sqrt{D}",
};

/** v(t) and v(t)² over two periods, with the mean square and RMS. */
export default function RmsExplorer({ wave: w0 = "sine" as Wave }: { wave?: Wave }) {
  const [w, setW] = useState<Wave>(w0);
  const [Vp, setVp] = useState(170);
  const [duty, setDuty] = useState(0.3);
  const f = useMemo(() => waveform(w, duty), [w, duty]);
  const s = useMemo(() => stats(f), [f]);
  const rms = s.rms * Vp;

  const sq = useMemo(() => {
    const pts: [number, number][] = [[0, 0]];
    for (let i = 0; i <= 400; i++) {
      const t = (2 * i) / 400;
      pts.push([t, f(t) ** 2]);
    }
    pts.push([2, 0]);
    return pts;
  }, [f]);

  return (
    <WidgetFrame
      title="Average vs RMS of a waveform"
      controls={
        <>
          <Segmented label="Waveform" value={w} onChange={setW} options={(Object.keys(LABELS) as Wave[]).map((v) => ({ value: v, label: LABELS[v] }))} />
          <Slider label="Peak Vp (V)" value={Vp} min={1} max={340} step={1} onChange={setVp} />
          {w === "pwm" && <Slider label="Duty D" value={duty} min={0.05} max={0.95} step={0.05} onChange={setDuty} format={(x) => x.toFixed(2)} />}
        </>
      }
      caption={
        <div className="space-y-1 text-sm">
          <p>
            <Tex
              tex={`V_{\\text{avg}} = \\tfrac1T\\int_0^T v\\,dt \\approx ${(s.avg * Vp).toFixed(2)}\\ \\text{V},\\qquad V_{\\text{rms}} = \\sqrt{\\tfrac1T\\int_0^T v^2\\,dt} = ${EXACT_TEX[w]} \\approx ${rms.toFixed(2)}\\ \\text{V}`}
            />
          </p>
          <p>
            <Tex tex={`P_{\\text{avg}}\\text{ into } 10\\ \\Omega = \\tfrac{V_{\\text{rms}}^2}{R} \\approx ${((rms * rms) / 10).toFixed(1)}\\ \\text{W}\\quad(\\text{exact factor } ${exactRms(w, duty).toFixed(4)})`} />
          </p>
          <p className="text-muted">
            White: the waveform scaled to peak 1. Shaded: <Tex tex="v^2" />. The dashed line is the mean of <Tex tex="v^2" />{" "}
            (equal areas above and below it), and the orange line is its square root, the RMS. A symmetric AC wave averages to
            zero but still heats a resistor: power follows <Tex tex="v^2" />, which is never negative.
          </p>
        </div>
      }
    >
      <Mafs height={260} viewBox={{ x: [-0.05, 2.05], y: [-1.25, 1.25], padding: 0 }} preserveAspectRatio={false} pan={false}>
        <Coordinates.Cartesian subdivisions={false} xAxis={{ lines: 0.25 }} yAxis={{ lines: 0.5 }} />
        <Polygon points={sq} color="var(--accent)" fillOpacity={0.22} strokeOpacity={0} />
        <Plot.OfX y={f} color="#F0F0F0" weight={2} minSamplingDepth={10} />
        <Line.Segment point1={[0, s.ms]} point2={[2, s.ms]} color="#888" style="dashed" />
        <Line.Segment point1={[0, s.rms]} point2={[2, s.rms]} color="#FFB36B" weight={2} />
      </Mafs>
    </WidgetFrame>
  );
}
