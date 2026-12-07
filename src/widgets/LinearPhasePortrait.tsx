import { useMemo, useState } from "react";
import { Coordinates, Line, Mafs, Plot, Point, Polyline, Text, useMovablePoint } from "mafs";
import { Tex } from "@/components/math/Tex";
import { Segmented, Slider, WidgetFrame } from "./WidgetFrame";
import { classify2, eig2, trajectory, type Mat2, type Vec2 } from "./linearSystem";

type Preset = "saddle" | "node" | "spiral" | "center" | "degenerate" | "custom";

const PRESETS: Record<Exclude<Preset, "custom">, Mat2> = {
  saddle: [1, 1, 4, 1],
  node: [-3, 1, 1, -3],
  spiral: [-0.5, 2, -2, -0.5],
  center: [0, 2, -2, 0],
  degenerate: [-1, 1, 0, -1],
};

const R = 4; // phase-plane half-width
const EIG_COLORS = ["#FFB36B", "#7FD4FF"];

const fmt = (x: number) => (Math.abs(x) < 5e-10 ? "0" : Number(x.toFixed(2)).toString());

function eigTex(re: number, im: number): string {
  if (Math.abs(im) < 1e-9) return fmt(re);
  const sign = im < 0 ? "-" : "+";
  return `${fmt(re)} ${sign} ${fmt(Math.abs(im))}i`;
}

/** Phase portrait of x' = Ax for any 2x2 matrix, with eigenvector lines and the trace–determinant plane. */
export default function LinearPhasePortrait({ preset: initial = "spiral" }: { preset?: Exclude<Preset, "custom"> }) {
  const [preset, setPreset] = useState<Preset>(initial);
  const [A, setA] = useState<Mat2>(PRESETS[initial] ?? PRESETS.spiral);
  const start = useMovablePoint([2, 1.5], {
    constrain: ([x, y]) => [Math.max(-R, Math.min(R, x)), Math.max(-R, Math.min(R, y))],
  });
  const x0: Vec2 = [start.point[0], start.point[1]];

  const setEntry = (i: number) => (v: number) => {
    setPreset("custom");
    setA((old) => {
      const next = [...old] as Mat2;
      next[i] = v;
      return next;
    });
  };

  const e = useMemo(() => eig2(A), [A]);
  const kind = useMemo(() => classify2(A, 1e-6), [A]);

  const arrows = useMemo(() => {
    const out: [Vec2, Vec2][] = [];
    for (let i = -6; i <= 6; i++)
      for (let j = -6; j <= 6; j++) {
        const x = (i * R) / 6.5;
        const y = (j * R) / 6.5;
        const u = A[0] * x + A[1] * y;
        const v = A[2] * x + A[3] * y;
        const L = Math.hypot(u, v);
        if (L < 1e-9) continue;
        const k = 0.22 / L;
        out.push([
          [x - (k * u) / 2, y - (k * v) / 2],
          [x + (k * u) / 2, y + (k * v) / 2],
        ]);
      }
    return out;
  }, [A]);

  const background = useMemo(() => {
    const seeds: Vec2[] = [];
    for (let k = 0; k < 10; k++) {
      const th = (2 * Math.PI * k) / 10 + 0.3;
      seeds.push([3.6 * Math.cos(th), 3.6 * Math.sin(th)]);
    }
    return seeds.flatMap((s) => [trajectory(A, s, 15, 500, 3 * R), trajectory(A, s, -15, 500, 3 * R)]);
  }, [A]);

  const forward = useMemo(() => trajectory(A, x0, 15, 700, 3 * R), [A, x0[0], x0[1]]); // eslint-disable-line react-hooks/exhaustive-deps
  const backward = useMemo(() => trajectory(A, x0, -15, 700, 3 * R), [A, x0[0], x0[1]]); // eslint-disable-line react-hooks/exhaustive-deps

  const T = e.trace;
  const D = e.det;
  const Tc = Math.max(-5.8, Math.min(5.8, T));
  const Dc = Math.max(-3.8, Math.min(9.8, D));

  const matrixTex = `A = \\begin{pmatrix} ${fmt(A[0])} & ${fmt(A[1])} \\\\ ${fmt(A[2])} & ${fmt(A[3])} \\end{pmatrix}`;
  const eigText =
    e.im[0] !== 0
      ? `\\lambda = ${eigTex(e.re[0], e.im[0])},\\ ${eigTex(e.re[1], e.im[1])}`
      : `\\lambda = ${fmt(e.re[0])},\\ ${fmt(e.re[1])}`;

  return (
    <WidgetFrame
      title="Linear phase portrait"
      controls={
        <>
          <Segmented
            label="Preset"
            value={preset}
            onChange={(p) => {
              setPreset(p);
              if (p !== "custom") setA(PRESETS[p]);
            }}
            options={[
              { value: "saddle", label: "Saddle" },
              { value: "node", label: "Node" },
              { value: "spiral", label: "Spiral" },
              { value: "center", label: "Center" },
              { value: "degenerate", label: "Degenerate" },
            ]}
          />
          <Slider label={<Tex tex="a" />} value={A[0]} min={-3} max={3} step={0.1} onChange={setEntry(0)} format={fmt} />
          <Slider label={<Tex tex="b" />} value={A[1]} min={-4} max={4} step={0.1} onChange={setEntry(1)} format={fmt} />
          <Slider label={<Tex tex="c" />} value={A[2]} min={-4} max={4} step={0.1} onChange={setEntry(2)} format={fmt} />
          <Slider label={<Tex tex="d" />} value={A[3]} min={-3} max={3} step={0.1} onChange={setEntry(3)} format={fmt} />
        </>
      }
      caption={
        <div className="space-y-1 text-sm">
          <p>
            <Tex tex={`${matrixTex},\\quad T = ${fmt(T)},\\ D = ${fmt(D)},\\ T^2 - 4D = ${fmt(e.disc)},\\quad ${eigText}`} />
          </p>
          <p>
            The origin is a <strong className="text-ink">{kind}</strong>.
          </p>
          <p className="text-muted">
            Left: the direction field of <Tex tex="\mathbf{x}^{\prime} = A\mathbf{x}" />, straight-line (eigenvector) solutions
            dashed in orange and blue when the eigenvalues are real, and the exact solution through the point you drag (bright:
            forward in time, faint: backward). Right: the trace–determinant plane. The parabola{" "}
            <Tex tex="D = T^2/4" /> separates nodes from spirals, the <Tex tex="T" />-axis below zero is saddle territory, and the
            positive <Tex tex="D" />-axis is where centers live. Move the sliders and watch the dot cross the boundaries.
          </p>
        </div>
      }
    >
      <div className="grid gap-3 sm:grid-cols-[3fr_2fr]">
        <Mafs height={320} viewBox={{ x: [-R, R], y: [-R, R], padding: 0 }} pan={false}>
          <Coordinates.Cartesian subdivisions={false} xAxis={{ lines: 1 }} yAxis={{ lines: 1 }} />
          {arrows.map((s, i) => (
            <Line.Segment key={i} point1={s[0]} point2={s[1]} color="#9A9A9A" opacity={0.55} />
          ))}
          {background.map((pts, i) =>
            pts.length > 1 ? <Polyline key={i} points={pts} color="#BDBDBD" weight={1} svgPolylineProps={{ opacity: 0.35 }} /> : null,
          )}
          {e.im[0] === 0 &&
            e.vectors.map(({ v }, i) => (
              <Line.ThroughPoints key={i} point1={[0, 0]} point2={v} color={EIG_COLORS[i % 2]} style="dashed" weight={2} />
            ))}
          {backward.length > 1 && <Polyline points={backward} color="var(--accent)" weight={2} svgPolylineProps={{ opacity: 0.35 }} />}
          {forward.length > 1 && <Polyline points={forward} color="var(--accent)" weight={3} />}
          <Point x={0} y={0} color="#F0F0F0" />
          {start.element}
        </Mafs>
        <Mafs height={320} viewBox={{ x: [-6, 6], y: [-4, 10], padding: 0 }} preserveAspectRatio={false} pan={false}>
          <Coordinates.Cartesian subdivisions={false} xAxis={{ lines: 2 }} yAxis={{ lines: 2 }} />
          <Plot.OfX y={(t) => (t * t) / 4} color="#FFB36B" weight={2} />
          <Text x={0} y={-2.2} size={12} color="#BDBDBD">
            saddles
          </Text>
          <Text x={-3} y={8} size={12} color="#BDBDBD">
            stable spiral
          </Text>
          <Text x={3} y={8} size={12} color="#BDBDBD">
            unstable spiral
          </Text>
          <Text x={-4.6} y={2.2} size={12} color="#BDBDBD">
            stable node
          </Text>
          <Text x={4.5} y={2.2} size={12} color="#BDBDBD">
            unstable node
          </Text>
          <Text x={0.25} y={9.3} size={12} color="#BDBDBD" attach="e">
            centers
          </Text>
          <Point x={Tc} y={Dc} color="var(--accent)" />
        </Mafs>
      </div>
    </WidgetFrame>
  );
}
