import { useEffect, useState } from "react";
import { Coordinates, Circle, Line, Mafs, Plot, Point, Text, Vector } from "mafs";
import { Pause, Play } from "lucide-react";
import { Tex } from "@/components/math/Tex";
import { Slider, WidgetFrame } from "./WidgetFrame";
import { halfPowerFrequencies, niceStep, qualityFactor, resonantFrequency, seriesAC, si } from "./circuits";

const C_R = "var(--accent)";
const C_L = "#FFB36B";
const C_C = "#7AB8FF";
const C_V = "#F0F0F0";
const C_DIM = "#9A9A9A";

const REV_PER_S = 0.2; // on-screen rotation rate (the real ω is far too fast to watch)
const LOG_MIN = 1; // 10 Hz
const LOG_MAX = 4; // 10 kHz

function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

const texSI = (x: number, unit: string) => {
  const [num = "", u = ""] = si(x, unit).split(" ");
  return u.startsWith("µ") ? `${num}\\ \\mu\\text{${u.slice(1)}}` : `${num}\\ \\text{${u}}`;
};

const btn = "inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line px-2.5 py-1 text-xs text-ink hover:border-[var(--accent)]";

const hz = (lg: number) => si(10 ** lg, "Hz");

/** Series RLC driven by V0 cos ωt: a rotating phasor diagram and the resonance curve I(f). */
export default function PhasorRLC() {
  const [V0, setV0] = useState(10);
  const [R, setR] = useState(50);
  const [Lm, setLm] = useState(100); // mH
  const [Cu, setCu] = useState(10); // µF
  const [lgf, setLgf] = useState(2);
  const [theta, setTheta] = useState(Math.PI / 6);
  const [playing, setPlaying] = useState(() => !prefersReducedMotion());

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      setTheta((x) => (x + 2 * Math.PI * REV_PER_S * dt) % (2 * Math.PI));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  const L = Lm * 1e-3;
  const C = Cu * 1e-6;
  const f = 10 ** lgf;
  const s = seriesAC(V0, R, L, C, f);
  const f0 = resonantFrequency(L, C);
  const Q = qualityFactor(R, L, C);
  const { f1, f2, bandwidth } = halfPowerFrequencies(R, L, C);
  const Imax = V0 / R;

  // Phasor diagram, scaled so the longest phasor fits.
  const sc = 1 / Math.max(V0, s.VR, s.VL, s.VC);
  const u = (a: number): [number, number] => [Math.cos(a), Math.sin(a)];
  const at = (len: number, a: number): [number, number] => [len * sc * Math.cos(a), len * sc * Math.sin(a)];
  const vR = at(s.VR, theta);
  const vL = at(s.VL, theta + Math.PI / 2);
  const vC = at(s.VC, theta - Math.PI / 2);
  const vX: [number, number] = [vR[0] + vL[0] + vC[0], vR[1] + vL[1] + vC[1]];
  const vTot = at(V0, theta + s.phi);
  const iDir = u(theta);
  const lab = (p: [number, number], k = 0.12): [number, number] => {
    const n = Math.hypot(p[0], p[1]) || 1;
    return [p[0] + (k * p[0]) / n, p[1] + (k * p[1]) / n];
  };

  // Resonance curve in mA against log10 f.
  const iTop = Imax * 1e3 * 1.15;
  const Ilog = (x: number) => seriesAC(V0, R, L, C, 10 ** x).I0 * 1e3;
  const phiDeg = (s.phi * 180) / Math.PI;
  const character = Math.abs(phiDeg) < 0.5 ? "at resonance (resistive)" : phiDeg > 0 ? "inductive: V leads I" : "capacitive: V lags I";

  return (
    <WidgetFrame
      title="Series RLC: phasors and resonance"
      controls={
        <>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={btn} onClick={() => setPlaying(!playing)} aria-pressed={playing}>
              {playing ? <Pause className="size-3.5" /> : <Play className="size-3.5" />} {playing ? "Pause rotation" : "Rotate phasors"}
            </button>
            <button type="button" className={btn} onClick={() => setLgf(Math.log10(f0))}>
              Jump to f₀
            </button>
          </div>
          <Slider label="Frequency f" value={lgf} min={LOG_MIN} max={LOG_MAX} step={0.005} onChange={setLgf} format={hz} />
          <Slider label="Amplitude V₀" value={V0} min={1} max={20} step={0.5} onChange={setV0} format={(x) => `${x.toFixed(1)} V`} />
          <Slider label="R" value={R} min={5} max={500} step={5} onChange={setR} format={(x) => `${x} Ω`} />
          <Slider label="L" value={Lm} min={10} max={500} step={5} onChange={setLm} format={(x) => `${x} mH`} />
          <Slider label="C" value={Cu} min={0.5} max={50} step={0.5} onChange={setCu} format={(x) => `${x.toFixed(1)} µF`} />
        </>
      }
      caption={
        <div className="space-y-1">
          <p>
            <Tex
              tex={`X_L = 2\\pi f L = ${texSI(s.XL, "Ω")},\\quad X_C = \\tfrac{1}{2\\pi f C} = ${texSI(s.XC, "Ω")},\\quad Z = \\sqrt{R^2 + (X_L - X_C)^2} = ${texSI(s.Z, "Ω")}`}
            />
          </p>
          <p>
            <Tex
              tex={`\\varphi = \\arctan\\tfrac{X_L - X_C}{R} = ${phiDeg.toFixed(1)}^\\circ,\\quad I_0 = V_0/Z = ${texSI(s.I0, "A")},\\quad \\cos\\varphi = ${s.pf.toFixed(3)},\\quad \\bar P = \\tfrac12 V_0 I_0\\cos\\varphi = ${texSI(s.Pavg, "W")}`}
            />
          </p>
          <p>
            <Tex
              tex={`V_R = ${texSI(s.VR, "V")},\\ V_L = ${texSI(s.VL, "V")},\\ V_C = ${texSI(s.VC, "V")};\\quad f_0 = \\tfrac{1}{2\\pi\\sqrt{LC}} = ${texSI(f0, "Hz")},\\ Q = ${Q.toFixed(2)},\\ \\Delta f = f_0/Q = ${texSI(bandwidth, "Hz")}`}
            />
          </p>
          <p className="text-muted">
            The circuit is {character}. Each phasor's horizontal shadow is that voltage right now; V_R stays in step with the
            current, V_L leads it by 90°, V_C lags by 90°, and they add tip to tail to V₀. Sweep f through f₀: X_L and X_C
            cancel, Z drops to R, φ passes through zero and the current peaks at V₀/R. Raise R to widen and flatten the peak (lower Q).
          </p>
        </div>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Mafs height={280} viewBox={{ x: [-1.25, 1.25], y: [-1.25, 1.25], padding: 0 }} pan={false} zoom={false}>
            <Coordinates.Cartesian subdivisions={false} xAxis={{ lines: 0.5, labels: () => "" }} yAxis={{ lines: 0.5, labels: () => "" }} />
            <Circle center={[0, 0]} radius={V0 * sc} color={C_DIM} fillOpacity={0} strokeStyle="dashed" weight={1} />
            {/* current direction (reference) */}
            <Line.Segment point1={[0, 0]} point2={[1.2 * iDir[0], 1.2 * iDir[1]]} color={C_DIM} style="dashed" weight={1} />
            <Text x={1.2 * iDir[0]} y={1.2 * iDir[1]} attach={iDir[1] >= 0 ? "n" : "s"} size={12} color={C_DIM}>
              I
            </Text>
            <Vector tip={vL} color={C_L} weight={2} opacity={0.8} />
            <Vector tip={vC} color={C_C} weight={2} opacity={0.8} />
            <Vector tip={vR} color={C_R} weight={3} />
            <Vector tail={vR} tip={vX} color={C_DIM} weight={2} style="dashed" />
            <Vector tip={vTot} color={C_V} weight={3.5} />
            <Text x={lab(vL)[0]} y={lab(vL)[1]} size={13} color={C_L}>
              V_L
            </Text>
            <Text x={lab(vC)[0]} y={lab(vC)[1]} size={13} color={C_C}>
              V_C
            </Text>
            <Text x={lab(vR)[0]} y={lab(vR)[1]} size={13} color={C_R}>
              V_R
            </Text>
            <Text x={lab(vTot, 0.16)[0]} y={lab(vTot, 0.16)[1]} size={13} color={C_V}>
              V
            </Text>
            {/* projections on the horizontal axis = instantaneous values */}
            <Line.Segment point1={[vTot[0], 0]} point2={vTot} color={C_V} opacity={0.35} />
            <Point x={vTot[0]} y={0} color={C_V} />
          </Mafs>
          <p className="mt-1 text-center text-xs text-muted">Phasors rotate counterclockwise; φ = {phiDeg.toFixed(1)}° from I to V</p>
        </div>
        <div>
          <Mafs height={280} viewBox={{ x: [LOG_MIN, LOG_MAX], y: [0, iTop], padding: 0 }} preserveAspectRatio={false} pan={false} zoom={false}>
            <Coordinates.Cartesian
              subdivisions={false}
              xAxis={{ lines: 1, labels: (x) => si(10 ** x, "").replace(" ", "") }}
              yAxis={{ lines: niceStep(iTop, 4), labels: (y) => (y === 0 ? "" : `${+y.toPrecision(3)}`) }}
            />
            <Line.Segment point1={[Math.log10(f0), 0]} point2={[Math.log10(f0), iTop]} color={C_DIM} style="dashed" />
            <Line.Segment point1={[Math.log10(f1), (Imax * 1e3) / Math.SQRT2]} point2={[Math.log10(f2), (Imax * 1e3) / Math.SQRT2]} color={C_L} weight={2} />
            <Plot.OfX y={Ilog} domain={[LOG_MIN, LOG_MAX]} color={C_R} weight={3} />
            <Text x={Math.log10(f0)} y={iTop} attach="se" size={12} color={C_DIM}>
              f₀
            </Text>
            <Point x={lgf} y={s.I0 * 1e3} color={C_V} />
          </Mafs>
          <p className="mt-1 text-center text-xs text-muted">Current amplitude I₀ (mA) against f (Hz, log scale); bar: bandwidth at I_max/√2</p>
        </div>
      </div>
    </WidgetFrame>
  );
}
