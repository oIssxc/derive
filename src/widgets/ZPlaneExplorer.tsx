import { useMemo, useState } from "react";
import { Circle, Coordinates, Line, Mafs, Plot, Point } from "mafs";
import { Tex } from "@/components/math/Tex";
import { Slider, WidgetFrame } from "./WidgetFrame";
import { biquadImpulse, pairCoeffs, polar, zMagnitude, zStability } from "./sampling";

const f2 = (x: number) => (Math.abs(x) < 5e-3 ? "0" : x.toFixed(2));
const sg = (x: number) => (x < 0 ? `- ${f2(-x)}` : `+ ${f2(x)}`);

/**
 * A second-order digital filter H(z) = K (z - q)(z - q̄)/((z - p)(z - p̄)).
 * Place the pole pair (radius r, angle θ) and the zero pair (radius ρ, angle θz) and watch
 * the unit circle, the impulse response h[n] and the gain |H(e^{jω})| on 0 ≤ ω ≤ π.
 */
export default function ZPlaneExplorer({
  r: r0 = 0.9,
  theta: th0 = 0.8,
  rz: rz0 = 1,
  thetaZ: thz0 = 3.14,
}: {
  r?: number;
  theta?: number;
  rz?: number;
  thetaZ?: number;
}) {
  const [r, setR] = useState(r0);
  const [th, setTh] = useState(th0);
  const [rz, setRz] = useState(rz0);
  const [thz, setThz] = useState(thz0);

  const sys = useMemo(() => {
    const p = polar(r, th);
    const q = polar(rz, thz);
    const poles = [p, { re: p.re, im: -p.im }];
    const zeros = [q, { re: q.re, im: -q.im }];
    let peak = 0;
    for (let i = 0; i <= 600; i++) peak = Math.max(peak, zMagnitude(zeros, poles, (Math.PI * i) / 600));
    const K = peak > 0 && Number.isFinite(peak) ? 1 / peak : 1;
    const a = pairCoeffs(p);
    const b = pairCoeffs(q).map((c) => c * K) as [number, number, number];
    const h = biquadImpulse(b, a, 31);
    return { poles, zeros, K, a, b, h, stab: zStability(poles) };
  }, [r, th, rz, thz]);

  const hMax = Math.min(6, Math.max(1, ...sys.h.map((v) => Math.abs(v) * 1.15)));
  const stabColor = sys.stab === "stable" ? "text-[#5FF4D0]" : sys.stab === "marginal" ? "text-[#FFD38C]" : "text-[#FF8C8C]";
  const HTex = `H(z) = ${f2(sys.K)}\\,\\dfrac{z^2 ${sg(-2 * rz * Math.cos(thz))}z ${sg(rz * rz)}}{z^2 ${sg(sys.a[1])}z ${sg(sys.a[2])}}`;

  return (
    <WidgetFrame
      title="z-plane poles, zeros and frequency response"
      controls={
        <>
          <Slider label={<Tex tex="r = \lvert p\rvert" />} value={r} min={0} max={1.1} step={0.01} onChange={setR} format={f2} />
          <Slider label={<Tex tex="\theta = \angle p" />} value={th} min={0} max={3.14} step={0.01} onChange={setTh} format={f2} />
          <Slider label={<Tex tex="\rho = \lvert q\rvert" />} value={rz} min={0} max={1.2} step={0.01} onChange={setRz} format={f2} />
          <Slider label={<Tex tex="\theta_z = \angle q" />} value={thz} min={0} max={3.14} step={0.01} onChange={setThz} format={f2} />
        </>
      }
      caption={
        <div className="space-y-1 text-sm">
          <p>
            <Tex tex={`${HTex},\\qquad p = ${f2(r)}e^{\\pm j${f2(th)}}`} />
            <span className={`ml-2 font-semibold ${stabColor}`}>{sys.stab}</span>
          </p>
          <p className="text-muted">
            Left: the z-plane with the unit circle; poles are dots, zeros are rings. Middle: the impulse response{" "}
            <Tex tex="h[n]" /> for a causal filter. Right: the gain <Tex tex="\lvert H(e^{j\omega})\rvert" /> for{" "}
            <Tex tex="0 \le \omega \le \pi" />, scaled to peak 1. Walking around the unit circle from <Tex tex="z = 1" /> (DC)
            to <Tex tex="z = -1" /> (Nyquist), the gain rises near a pole and dips near a zero; a zero on the circle is a
            perfect notch. Push <Tex tex="r" /> past 1 and <Tex tex="h[n]" /> grows without bound.
          </p>
        </div>
      }
    >
      <div className="grid gap-3 lg:grid-cols-3">
        <Mafs height={240} viewBox={{ x: [-1.4, 1.4], y: [-1.4, 1.4], padding: 0 }} pan={false}>
          <Coordinates.Cartesian subdivisions={false} xAxis={{ lines: 0.5 }} yAxis={{ lines: 0.5 }} />
          <Circle center={[0, 0]} radius={1} color="#5FF4D0" fillOpacity={0.05} />
          {sys.poles.map((p, i) => (
            <Point key={`p${i}`} x={p.re} y={p.im} color="var(--accent)" />
          ))}
          {sys.zeros.map((q, i) => (
            <Circle key={`z${i}`} center={[q.re, q.im]} radius={0.06} color="#F0F0F0" fillOpacity={0} />
          ))}
        </Mafs>
        <Mafs height={240} viewBox={{ x: [-1, 31], y: [-hMax, hMax], padding: 0 }} preserveAspectRatio={false} pan={false}>
          <Coordinates.Cartesian subdivisions={false} xAxis={{ lines: 5 }} yAxis={{ lines: hMax > 3 ? 1 : 0.5 }} />
          {sys.h.map((v, n) => {
            const c = Math.max(-3 * hMax, Math.min(3 * hMax, v));
            return (
              <g key={n}>
                <Line.Segment point1={[n, 0]} point2={[n, c]} color="var(--accent)" opacity={0.7} />
                <Point x={n} y={c} color="var(--accent)" />
              </g>
            );
          })}
        </Mafs>
        <Mafs height={240} viewBox={{ x: [0, Math.PI], y: [0, 1.15], padding: 0 }} preserveAspectRatio={false} pan={false}>
          <Coordinates.Cartesian subdivisions={false} xAxis={{ lines: Math.PI / 4, labels: (x) => (Math.abs(x - Math.PI) < 1e-6 ? "π" : Math.abs(x - Math.PI / 2) < 1e-6 ? "π/2" : "") }} yAxis={{ lines: 0.25 }} />
          <Plot.OfX y={(w) => Math.min(3, zMagnitude(sys.zeros, sys.poles, w, sys.K))} domain={[0, Math.PI]} color="#FFD38C" weight={2.5} minSamplingDepth={9} />
        </Mafs>
      </div>
    </WidgetFrame>
  );
}
