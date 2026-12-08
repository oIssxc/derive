import { useMemo, useState } from "react";
import { Coordinates, Line, Mafs, Plot, Point } from "mafs";
import { Tex } from "@/components/math/Tex";
import { Segmented, Slider, WidgetFrame } from "./WidgetFrame";
import { heatSolution, profile, type HeatBc, type Profile } from "./pdemodes";

const PROFILES: { value: Profile; label: string }[] = [
  { value: "uniform", label: "Uniform" },
  { value: "hat", label: "Hat" },
  { value: "step", label: "Hot slab" },
  { value: "ramp", label: "Ramp" },
];

const BCS: { value: HeatBc; label: string }[] = [
  { value: "dirichlet", label: "Ends at 0" },
  { value: "insulated", label: "Insulated" },
  { value: "fixed", label: "Ends at T₁, T₂" },
];

const N = 60;
const SHOWN = 12;
const TAU_MAX = 0.3;

/**
 * Heat flow in a rod 0 <= x <= 1, u_t = u_xx (time is τ = kt/L²): the profile now, the starting profile and the
 * steady state, plus the size of each Fourier mode at the current time so the learner sees high modes die first.
 */
export default function HeatRod({ profile: p0 = "uniform" as Profile, bc: bc0 = "dirichlet" as HeatBc }: { profile?: Profile; bc?: HeatBc }) {
  const [p, setP] = useState<Profile>(p0);
  const [bc, setBc] = useState<HeatBc>(bc0);
  const [s, setS] = useState(0.15);
  const [T1, setT1] = useState(0.2);
  const [T2, setT2] = useState(0.8);
  const tau = TAU_MAX * s * s;

  const sol = useMemo(() => heatSolution((x) => profile(p, x), bc, N, T1, T2), [p, bc, T1, T2]);
  const modes = sol.modes(tau);
  const big = Math.max(1e-9, ...sol.modes(0).slice(1, SHOWN + 1));
  // Ratio of the slowest decaying mode to everything else: how well one term describes u right now.
  const lead = modes[1] ?? 0;
  const rest = modes.slice(2).reduce((a, b) => a + b, 0);

  return (
    <WidgetFrame
      title="Heat flow in a rod"
      controls={
        <>
          <Segmented label="Start" value={p} onChange={setP} options={PROFILES} />
          <Segmented label="Ends" value={bc} onChange={setBc} options={BCS} />
          <Slider label={<Tex tex="\tau = kt/L^2" />} value={s} min={0} max={1} step={0.005} onChange={setS} format={() => tau.toFixed(4)} />
          {bc === "fixed" && (
            <>
              <Slider label={<Tex tex="T_1\ (x = 0)" />} value={T1} min={0} max={1} step={0.05} onChange={setT1} format={(v) => v.toFixed(2)} />
              <Slider label={<Tex tex="T_2\ (x = L)" />} value={T2} min={0} max={1} step={0.05} onChange={setT2} format={(v) => v.toFixed(2)} />
            </>
          )}
        </>
      }
      caption={
        <div className="space-y-1 text-sm">
          <p>
            <Tex
              tex={
                bc === "insulated"
                  ? "u = \\frac{a_0}{2} + \\sum_{n \\ge 1} a_n e^{-n^2\\pi^2\\tau}\\cos n\\pi x"
                  : bc === "fixed"
                    ? "u = \\underbrace{T_1 + (T_2 - T_1)x}_{\\text{steady state}} + \\sum_{n \\ge 1} b_n e^{-n^2\\pi^2\\tau}\\sin n\\pi x"
                    : "u = \\sum_{n \\ge 1} b_n e^{-n^2\\pi^2\\tau}\\sin n\\pi x"
              }
            />
          </p>
          <p>
            <Tex tex={`\\text{slowest mode} = ${lead.toFixed(3)},\\qquad \\text{all faster modes together} \\le ${rest.toFixed(3)}`} />
          </p>
          <p className="text-muted">
            Solid: the temperature now. Dashed: the start. Dotted: the steady state it heads for. The bars are the sizes of
            modes 1 to {SHOWN} at this moment: mode <Tex tex="n" /> shrinks like <Tex tex="e^{-n^2\pi^2\tau}" />, so the jagged
            high modes vanish almost at once and by <Tex tex="\tau \approx 0.1" /> one sine (or cosine) hump is all that is left.
            Insulated ends keep the heat in, so the rod settles at its average temperature.
          </p>
        </div>
      }
    >
      <div className="grid gap-3 sm:grid-cols-[2fr_1fr]">
        <Mafs height={260} viewBox={{ x: [0, 1], y: [-0.1, 1.15], padding: 0.04 }} preserveAspectRatio={false} pan={false}>
          <Coordinates.Cartesian subdivisions={false} xAxis={{ lines: 0.25 }} yAxis={{ lines: 0.25 }} />
          <Plot.OfX y={(x) => profile(p, x)} domain={[0, 1]} color="#9A9A9A" style="dashed" weight={1.5} />
          <Plot.OfX y={sol.steady} domain={[0, 1]} color="#FFB36B" style="dashed" opacity={0.6} weight={1.5} />
          <Plot.OfX y={(x) => sol.u(x, tau)} domain={[0, 1]} color="var(--accent)" weight={3} minSamplingDepth={8} />
        </Mafs>
        <Mafs height={260} viewBox={{ x: [0, SHOWN + 1], y: [-0.03, 1.1], padding: 0 }} preserveAspectRatio={false} pan={false}>
          <Coordinates.Cartesian subdivisions={false} xAxis={{ lines: 2 }} yAxis={false} />
          {modes.slice(1, SHOWN + 1).map((c, i) => {
            const h = c / big;
            return h > 1e-4 ? (
              <g key={i}>
                <Line.Segment point1={[i + 1, 0]} point2={[i + 1, h]} color={i === 0 ? "var(--accent)" : "#FFB36B"} weight={3} />
                <Point x={i + 1} y={h} color={i === 0 ? "var(--accent)" : "#FFB36B"} />
              </g>
            ) : null;
          })}
        </Mafs>
      </div>
    </WidgetFrame>
  );
}
