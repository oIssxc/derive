import { useMemo, useState } from "react";
import { Coordinates, Line, Mafs, Plot, Point } from "mafs";
import { Tex } from "@/components/math/Tex";
import { Segmented, Slider, WidgetFrame } from "./WidgetFrame";
import { drivenResponse, gain, oscillatorParams, practicalResonance } from "./driven";

type Mode = "mechanical" | "rlc";

const LABELS: Record<Mode, { m: string; g: string; k: string; F: string; x: string; eq: string }> = {
  mechanical: { m: "m", g: "\\gamma", k: "k", F: "F_0", x: "x", eq: "mx^{\\prime\\prime} + \\gamma x^{\\prime} + kx = F_0\\cos\\omega t" },
  rlc: { m: "L", g: "R", k: "1/C", F: "E_0", x: "q", eq: "Lq^{\\prime\\prime} + Rq^{\\prime} + \\tfrac{1}{C}q = E_0\\cos\\omega t" },
};

const fx = (x: number, d = 2) => (!Number.isFinite(x) ? "\\infty" : Math.abs(x) < 5e-13 ? "0" : x.toFixed(d));

/**
 * Driven damped oscillator (mass–spring–damper or series RLC): the transient, the steady state and their sum,
 * next to the amplitude (resonance) curve with the current drive frequency marked.
 */
export default function DrivenOscillator({
  mode: mode0 = "mechanical",
  m = 1,
  k = 1,
  F0 = 1,
  gamma: g0 = 0.25,
  omega: w0 = 0.8,
}: {
  mode?: Mode;
  m?: number;
  k?: number;
  F0?: number;
  gamma?: number;
  omega?: number;
}) {
  const [mode, setMode] = useState<Mode>(mode0);
  const [gamma, setGamma] = useState(g0);
  const [omega, setOmega] = useState(w0);
  const [show, setShow] = useState<"all" | "total">("all");
  const L = LABELS[mode];

  const { omega0, zeta, Q } = oscillatorParams(m, gamma, k);
  const wr = practicalResonance(m, gamma, k);
  const resp = useMemo(() => drivenResponse(m, gamma, k, F0, omega), [m, gamma, k, F0, omega]);
  const { steady } = resp;

  // Time window: about six natural periods.
  const T = (12 * Math.PI) / omega0;
  const Y = useMemo(() => {
    let mx = Math.abs(F0) / k;
    for (let i = 0; i <= 400; i++) mx = Math.max(mx, Math.abs(resp.x((T * i) / 400)));
    return Math.min(mx * 1.15, (12 * Math.abs(F0)) / k) || 1;
  }, [resp, T, F0, k]);
  const clip = (v: number) => Math.max(-1.5 * Y, Math.min(1.5 * Y, v));

  // Resonance curve: steady amplitude F0 * gain over 0 .. 3 omega0, capped for the undamped case.
  const W = 3 * omega0;
  const cap = (10 * Math.abs(F0)) / k;
  const peak = wr !== null ? Math.abs(F0) * gain(m, gamma, k, wr) : Math.abs(F0) / k;
  const G = Math.min(cap, Math.max(peak, Math.abs(F0) / k)) * 1.15;
  const amp = (w: number) => Math.min(cap * 1.2, Math.abs(F0) * gain(m, gamma, k, w));
  const ampNow = steady.resonant ? Infinity : steady.amplitude;

  const deg = (steady.phase * 180) / Math.PI;
  return (
    <WidgetFrame
      title="Driven oscillator and resonance"
      controls={
        <>
          <Segmented
            label="Model"
            value={mode}
            onChange={setMode}
            options={[
              { value: "mechanical", label: "Mass–spring–damper" },
              { value: "rlc", label: "Series RLC" },
            ]}
          />
          <Segmented
            label="Curves"
            value={show}
            onChange={setShow}
            options={[
              { value: "all", label: "Total + parts" },
              { value: "total", label: "Total only" },
            ]}
          />
          <Slider
            label={<Tex tex={`${L.g}\\ \\text{(damping)}`} />}
            value={gamma}
            min={0}
            max={2.5 * Math.sqrt(k * m)}
            step={0.01 * Math.sqrt(k * m)}
            onChange={setGamma}
            format={(x) => x.toFixed(2)}
          />
          <Slider
            label={<Tex tex="\omega\ \text{(drive)}" />}
            value={omega}
            min={0.05 * omega0}
            max={W}
            step={0.01 * omega0}
            onChange={setOmega}
            format={(x) => x.toFixed(2)}
          />
        </>
      }
      caption={
        <div className="space-y-1 text-sm">
          <p>
            <Tex
              tex={`${L.eq},\\quad ${L.m} = ${fx(m)},\\ ${L.k} = ${fx(k)},\\ ${L.F} = ${fx(F0)},\\ ${L.x}(0) = ${L.x}^{\\prime}(0) = 0`}
            />
          </p>
          <p>
            <Tex
              tex={`\\omega_0 = ${fx(omega0)},\\ \\zeta = ${fx(zeta)},\\ Q = ${fx(Q)},\\ \\omega_r = ${wr === null ? "\\text{none}" : fx(wr)}`}
            />
          </p>
          <p>
            {steady.resonant ? (
              <Tex tex={`\\text{Undamped drive at } \\omega_0:\\ ${L.x}_p = \\frac{${L.F}}{2${L.m}\\omega_0}\\,t\\sin\\omega_0 t \\text{ grows without bound}`} />
            ) : (
              <Tex tex={`\\text{steady amplitude } ${fx(ampNow, 3)},\\quad \\text{phase lag } ${fx(deg, 1)}^\\circ`} />
            )}
          </p>
          <p className="text-muted">
            Left: the response from rest (solid) is the decaying transient (faint) plus the steady state (dashed). Right: the
            steady-state amplitude against drive frequency, with your <Tex tex="\omega" /> marked. Turn the damping down and
            drive near <Tex tex="\omega_0" />: the peak grows like <Tex tex="Q" />. With zero damping and{" "}
            <Tex tex="\omega" /> close to <Tex tex="\omega_0" /> you see beats; exactly at <Tex tex="\omega_0" /> the response
            grows linearly. Once <Tex tex={`${L.g}^2 \\ge 2${L.k === "1/C" ? "L/C" : "km"}`} /> the curve has no peak at all.
          </p>
        </div>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Mafs height={280} viewBox={{ x: [0, T], y: [-Y, Y], padding: 0 }} preserveAspectRatio={false} pan={false}>
          <Coordinates.Cartesian subdivisions={false} xAxis={{ lines: Math.max(1, Math.round(T / 8)) }} yAxis={{ lines: false }} />
          {show === "all" && (
            <>
              <Plot.OfX y={(t) => clip(resp.xc(t))} domain={[0, T]} color="#9A9A9A" opacity={0.55} weight={1.5} />
              <Plot.OfX y={(t) => clip(resp.xp(t))} domain={[0, T]} color="#FFB36B" style="dashed" weight={2} />
            </>
          )}
          <Plot.OfX y={(t) => clip(resp.x(t))} domain={[0, T]} color="var(--accent)" weight={3} />
        </Mafs>
        <Mafs height={280} viewBox={{ x: [0, W], y: [0, G], padding: 0 }} preserveAspectRatio={false} pan={false}>
          <Coordinates.Cartesian subdivisions={false} xAxis={{ lines: omega0 }} yAxis={{ lines: false }} />
          <Line.Segment point1={[omega0, 0]} point2={[omega0, G]} color="#9A9A9A" opacity={0.5} style="dashed" />
          <Plot.OfX y={amp} domain={[0.001, W]} color="var(--accent)" weight={3} />
          <Point x={omega} y={Math.min(G, amp(omega))} color="#FFB36B" />
          {wr !== null && Number.isFinite(peak) && peak < G && <Point x={wr} y={peak} color="#F0F0F0" />}
        </Mafs>
      </div>
    </WidgetFrame>
  );
}
