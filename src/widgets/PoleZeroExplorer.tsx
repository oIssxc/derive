import { useMemo, useState } from "react";
import { Coordinates, Line, Mafs, Plot, Point, Polygon } from "mafs";
import { Tex } from "@/components/math/Tex";
import { Segmented, Slider, WidgetFrame } from "./WidgetFrame";
import { buildSystem, magnitude, overshootFormula, type PoleMode } from "./polezero";

const f = (x: number, d = 2) => (Math.abs(x) < 5e-13 ? "0" : x.toFixed(d));
const sg = (x: number, d = 2) => (x < 0 ? `- ${f(-x, d)}` : `+ ${f(x, d)}`);

type Resp = "step" | "impulse";

/**
 * Pole-zero explorer for H(s) = K(s - z)/((s - p1)(s - p2)), normalized to DC gain 1 when possible.
 * Drag the poles with sliders and watch the impulse or step response and the frequency response |H(jω)| change.
 */
export default function PoleZeroExplorer({
  mode: mode0 = "complex",
  sigma: sigma0 = -0.5,
  omega: omega0 = 2,
}: {
  mode?: PoleMode;
  sigma?: number;
  omega?: number;
}) {
  const [mode, setMode] = useState<PoleMode>(mode0);
  const [sigma, setSigma] = useState(sigma0);
  const [omega, setOmega] = useState(omega0);
  const [p1, setP1] = useState(-0.5);
  const [p2, setP2] = useState(-2);
  const [hasZero, setHasZero] = useState<"none" | "zero">("none");
  const [z, setZ] = useState(-3);
  const [resp, setResp] = useState<Resp>("step");

  const sys = useMemo(
    () => buildSystem({ mode, sigma, omega, p1, p2, zero: hasZero === "zero" ? z : null }),
    [mode, sigma, omega, p1, p2, hasZero, z],
  );

  const R = 4;
  const T = 12;
  const y = (t: number) => (resp === "step" ? sys.step(t) : sys.h(t));
  const samples = useMemo(() => {
    let lo = 0;
    let hi = 0;
    for (let i = 0; i <= 240; i++) {
      const v = resp === "step" ? sys.step((T * i) / 240) : sys.h((T * i) / 240);
      if (Number.isFinite(v)) {
        lo = Math.min(lo, v);
        hi = Math.max(hi, v);
      }
    }
    return { lo, hi };
  }, [sys, resp]);
  const Y = Math.min(6, Math.max(1.5, samples.hi * 1.15, -samples.lo * 1.15));
  const clip = (v: number) => Math.max(-3 * Y, Math.min(3 * Y, v));

  const W = 6;
  const magMax = useMemo(() => {
    let m = 1;
    for (let i = 0; i <= 300; i++) m = Math.max(m, magnitude(sys, (W * i) / 300));
    return Math.min(8, m * 1.15);
  }, [sys]);

  const [q1, q2] = sys.poles;
  const polesTex =
    mode === "complex" ? `p = ${f(q1.re)} \\pm ${f(Math.abs(q1.im))}\\,j` : `p_1 = ${f(q1.re)},\\ p_2 = ${f(q2.re)}`;
  const numTex = sys.zero === null ? f(sys.K) : `${f(sys.K)}\\,(s ${sg(-sys.zero)})`;
  const HTex = `H(s) = \\dfrac{${numTex}}{s^2 ${sg(sys.a1)}s ${sg(sys.a0)}}`;
  const stabColor = sys.stability === "stable" ? "text-[#5FF4D0]" : sys.stability === "marginal" ? "text-[#FFD38C]" : "text-[#FF8C8C]";
  const under = mode === "complex" && sys.stability === "stable" && Math.abs(omega) > 1e-9;

  return (
    <WidgetFrame
      title="Poles, zeros and response"
      controls={
        <>
          <Segmented
            label="Poles"
            value={mode}
            onChange={setMode}
            options={[
              { value: "complex", label: "Complex pair" },
              { value: "real", label: "Two real" },
            ]}
          />
          {mode === "complex" ? (
            <>
              <Slider label={<Tex tex="\sigma = \operatorname{Re} p" />} value={sigma} min={-3} max={1} step={0.05} onChange={setSigma} format={(x) => x.toFixed(2)} />
              <Slider label={<Tex tex="\omega = \operatorname{Im} p" />} value={omega} min={0} max={3.5} step={0.05} onChange={setOmega} format={(x) => x.toFixed(2)} />
            </>
          ) : (
            <>
              <Slider label={<Tex tex="p_1" />} value={p1} min={-3.5} max={1} step={0.05} onChange={setP1} format={(x) => x.toFixed(2)} />
              <Slider label={<Tex tex="p_2" />} value={p2} min={-3.5} max={1} step={0.05} onChange={setP2} format={(x) => x.toFixed(2)} />
            </>
          )}
          <Segmented
            label="Zero"
            value={hasZero}
            onChange={setHasZero}
            options={[
              { value: "none", label: "None" },
              { value: "zero", label: "Real zero" },
            ]}
          />
          {hasZero === "zero" && (
            <Slider label={<Tex tex="z" />} value={z} min={-3.5} max={2} step={0.05} onChange={setZ} format={(x) => x.toFixed(2)} />
          )}
          <Segmented
            label="Response"
            value={resp}
            onChange={setResp}
            options={[
              { value: "step", label: "Step" },
              { value: "impulse", label: "Impulse" },
            ]}
          />
        </>
      }
      caption={
        <div className="space-y-1 text-sm">
          <p>
            <Tex tex={`${HTex},\\qquad ${polesTex}`} />
            <span className={`ml-2 font-semibold ${stabColor}`}>{sys.stability}</span>
          </p>
          {mode === "complex" && (
            <p>
              <Tex
                tex={`\\omega_n = ${f(sys.wn)},\\quad \\zeta = ${f(sys.zeta)}${under && sys.zero === null && sys.zeta < 1 ? `,\\quad \\text{overshoot} \\approx ${f(overshootFormula(sys.zeta), 1)}\\%` : ""}`}
              />
            </p>
          )}
          <p className="text-muted">
            Left: the s-plane, with poles as dots and the zero as a ring; the shaded half-plane is the stable region. Middle: the
            step or impulse response. Right: the gain <Tex tex="\lvert H(j\omega)\rvert" /> against frequency. Move a complex pair
            toward the imaginary axis and the response rings longer while a resonant peak grows in the gain plot. Push any pole
            into the right half-plane and the response blows up.
          </p>
        </div>
      }
    >
      <div className="grid gap-3 lg:grid-cols-3">
        <Mafs height={240} viewBox={{ x: [-R, R / 2], y: [-R, R], padding: 0 }} preserveAspectRatio={false} pan={false}>
          <Polygon
            points={[
              [-R * 2, -R * 2],
              [0, -R * 2],
              [0, R * 2],
              [-R * 2, R * 2],
            ]}
            color="#5FF4D0"
            fillOpacity={0.07}
            strokeOpacity={0}
          />
          <Coordinates.Cartesian subdivisions={false} />
          {sys.poles.map((p, i) => (
            <Point key={i} x={p.re} y={p.im} color={sys.repeated ? "#FFB36B" : "var(--accent)"} />
          ))}
          {sys.zero !== null && (
            <>
              <Point x={sys.zero} y={0} color="#F0F0F0" opacity={0.9} />
              <Line.Segment point1={[sys.zero - 0.18, 0]} point2={[sys.zero + 0.18, 0]} color="#F0F0F0" />
            </>
          )}
        </Mafs>
        <Mafs height={240} viewBox={{ x: [0, T], y: [-Y, Y], padding: 0 }} preserveAspectRatio={false} pan={false}>
          <Coordinates.Cartesian subdivisions={false} xAxis={{ lines: 2 }} yAxis={{ lines: Y > 3 ? 1 : 0.5 }} />
          {resp === "step" && sys.stability === "stable" && (
            <Plot.OfX y={() => sys.step(400)} domain={[0, T]} color="#9A9A9A" opacity={0.6} style="dashed" />
          )}
          <Plot.OfX y={(t) => clip(y(t))} domain={[0, T]} color="var(--accent)" weight={3} />
        </Mafs>
        <Mafs height={240} viewBox={{ x: [0, W], y: [0, magMax], padding: 0 }} preserveAspectRatio={false} pan={false}>
          <Coordinates.Cartesian subdivisions={false} xAxis={{ lines: 1 }} yAxis={{ lines: magMax > 4 ? 1 : 0.5 }} />
          <Plot.OfX y={(w) => Math.min(magMax * 3, magnitude(sys, w))} domain={[0, W]} color="#FFD38C" weight={2.5} />
        </Mafs>
      </div>
    </WidgetFrame>
  );
}
