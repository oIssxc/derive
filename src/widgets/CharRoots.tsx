import { useMemo, useState } from "react";
import { Coordinates, Line, Mafs, Plot, Point, Polygon } from "mafs";
import { Tex } from "@/components/math/Tex";
import { Segmented, Slider, WidgetFrame } from "./WidgetFrame";
import { regime, solveIvp } from "./charroots";

type Preset = "over" | "critical" | "under" | "undamped" | "growing";

const PRESETS: Record<Preset, { label: string; a: number; b: number; c: number }> = {
  over: { label: "Overdamped", a: 1, b: 3, c: 1 },
  critical: { label: "Critical", a: 1, b: 2, c: 1 },
  under: { label: "Underdamped", a: 1, b: 0.6, c: 4 },
  undamped: { label: "Undamped", a: 1, b: 0, c: 4 },
  growing: { label: "Unstable", a: 1, b: -0.4, c: 2 },
};

const f = (x: number, d = 2) => (Math.abs(x) < 5e-13 ? "0" : x.toFixed(d));
/** Signed term like "+ 2.00" or "- 0.50" for building formulas. */
const sg = (x: number, d = 2) => (x < 0 ? `- ${f(-x, d)}` : `+ ${f(x, d)}`);

/**
 * Characteristic-roots explorer for a y'' + b y' + c y = 0: the roots in the complex plane next to the
 * solution with y(0) = y0, y'(0) = v0. Moving the roots left speeds up decay; moving them off the real
 * axis turns decay into oscillation.
 */
export default function CharRoots({ a: a0 = 1, b: b0 = 0.6, c: c0 = 4 }: { a?: number; b?: number; c?: number }) {
  const [a, setA] = useState(a0);
  const [b, setB] = useState(b0);
  const [c, setC] = useState(c0);
  const [y0, setY0] = useState(1);
  const [v0, setV0] = useState(0);
  const [preset, setPreset] = useState<Preset | "custom">("custom");

  const choose = (p: Preset | "custom") => {
    setPreset(p);
    if (p === "custom") return;
    setA(PRESETS[p].a);
    setB(PRESETS[p].b);
    setC(PRESETS[p].c);
  };
  const touch = (set: (v: number) => void) => (v: number) => {
    setPreset("custom");
    set(v);
  };

  const sol = useMemo(() => solveIvp(a, b, c, y0, v0), [a, b, c, y0, v0]);
  const { info } = sol;
  const label = regime(a, b, c);

  const roots: [number, number][] =
    info.kind === "complex"
      ? [
          [info.alpha, info.beta],
          [info.alpha, -info.beta],
        ]
      : info.kind === "repeated"
        ? [[info.r1, 0]]
        : [
            [info.r1, 0],
            [info.r2, 0],
          ];
  const R = Math.max(2, ...roots.map(([x, y]) => Math.max(Math.abs(x), Math.abs(y)))) * 1.2;
  const T = 10;
  const Y = Math.max(1.5, Math.abs(y0) * 1.6, Math.abs(v0) * 0.8);
  const clip = (v: number) => Math.max(-4 * Y, Math.min(4 * Y, v));

  const rootsTex =
    info.kind === "complex"
      ? `r = ${f(info.alpha)} \\pm ${f(info.beta)}\\,i`
      : info.kind === "repeated"
        ? `r = ${f(info.r1)}\\ \\text{(double)}`
        : `r_1 = ${f(info.r1)},\\ r_2 = ${f(info.r2)}`;
  const solTex =
    info.kind === "complex"
      ? `y = e^{${f(info.alpha)}t}\\left(${f(sol.c1)}\\cos ${f(info.beta)}t ${sg(sol.c2)}\\sin ${f(info.beta)}t\\right)`
      : info.kind === "repeated"
        ? `y = \\left(${f(sol.c1)} ${sg(sol.c2)}\\,t\\right)e^{${f(info.r1)}t}`
        : `y = ${f(sol.c1)}\\,e^{${f(info.r1)}t} ${sg(sol.c2)}\\,e^{${f(info.r2)}t}`;

  return (
    <WidgetFrame
      title="Characteristic roots"
      controls={
        <>
          <Segmented
            label="Preset"
            value={preset}
            onChange={choose}
            options={[
              ...(Object.keys(PRESETS) as Preset[]).map((p) => ({ value: p, label: PRESETS[p].label })),
              { value: "custom" as const, label: "Custom" },
            ]}
          />
          <Slider label={<Tex tex="a" />} value={a} min={0.25} max={3} step={0.05} onChange={touch(setA)} format={(x) => x.toFixed(2)} />
          <Slider label={<Tex tex="b" />} value={b} min={-2} max={6} step={0.1} onChange={touch(setB)} format={(x) => x.toFixed(1)} />
          <Slider label={<Tex tex="c" />} value={c} min={-3} max={10} step={0.1} onChange={touch(setC)} format={(x) => x.toFixed(1)} />
          <Slider label={<Tex tex="y(0)" />} value={y0} min={-2} max={2} step={0.1} onChange={setY0} format={(x) => x.toFixed(1)} />
          <Slider label={<Tex tex="y^{\prime}(0)" />} value={v0} min={-4} max={4} step={0.1} onChange={setV0} format={(x) => x.toFixed(1)} />
        </>
      }
      caption={
        <div className="space-y-1 text-sm">
          <p>
            <Tex tex={`${f(a)}r^2 ${sg(b, 1)}r ${sg(c, 1)} = 0,\\quad b^2 - 4ac = ${f(info.disc)},\\quad ${rootsTex}`} />
          </p>
          <p>
            <Tex tex={solTex} />
            <span className="ml-2 font-semibold text-ink">{label}</span>
          </p>
          <p className="text-muted">
            Left: the roots in the complex plane (real part across, imaginary part up); the shaded half-plane is where
            solutions decay. Right: the solution with your initial conditions. The real part of a root sets the decay or growth
            rate; the imaginary part sets the oscillation frequency. Slide <Tex tex="b" /> down through{" "}
            <Tex tex="2\sqrt{ac}" /> and watch two real roots collide (critical damping) and split vertically into a conjugate
            pair.
          </p>
        </div>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Mafs height={280} viewBox={{ x: [-R, R], y: [-R, R], padding: 0 }} preserveAspectRatio={false} pan={false}>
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
          {info.kind === "complex" && (
            <Line.Segment point1={[info.alpha, -info.beta]} point2={[info.alpha, info.beta]} color="#9A9A9A" opacity={0.5} style="dashed" />
          )}
          {roots.map(([x, y], i) => (
            <Point key={i} x={x} y={y} color={info.kind === "repeated" ? "#FFB36B" : "var(--accent)"} />
          ))}
        </Mafs>
        <Mafs height={280} viewBox={{ x: [0, T], y: [-Y, Y], padding: 0 }} preserveAspectRatio={false} pan={false}>
          <Coordinates.Cartesian subdivisions={false} xAxis={{ lines: 1 }} yAxis={{ lines: Y > 3 ? 1 : 0.5 }} />
          {info.kind === "complex" && sol.amplitude > 0 && (
            <>
              <Plot.OfX y={(t) => clip(sol.amplitude * Math.exp(info.alpha * t))} domain={[0, T]} color="#9A9A9A" opacity={0.6} style="dashed" />
              <Plot.OfX y={(t) => clip(-sol.amplitude * Math.exp(info.alpha * t))} domain={[0, T]} color="#9A9A9A" opacity={0.6} style="dashed" />
            </>
          )}
          <Plot.OfX y={(t) => clip(sol.y(t))} domain={[0, T]} color="var(--accent)" weight={3} />
          <Point x={0} y={y0} color="#F0F0F0" />
        </Mafs>
      </div>
    </WidgetFrame>
  );
}
