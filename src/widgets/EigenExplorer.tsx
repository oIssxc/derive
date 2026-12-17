import { useState } from "react";
import { Coordinates, Line, Mafs, Plot, Vector } from "mafs";
import { Tex } from "@/components/math/Tex";
import { Segmented, Slider, WidgetFrame } from "./WidgetFrame";
import { alignment, apply2, eigenSummary, type Mat2 } from "./linalg";

const CX = "#5FF4D0";
const CA = "#FFB36B";

const PRESETS: Record<string, { label: string; M: Mat2; note: string }> = {
  distinct: { label: "Two real", M: [4, 1, 2, 3], note: "Eigenvalues 5 and 2. Along one line Ax is 5 times x; along the other it is 2 times x. They are not perpendicular (A is not symmetric)." },
  symmetric: { label: "Symmetric", M: [2, 1, 1, 2], note: "A symmetric matrix: the eigen-directions (λ = 3 and λ = 1) are perpendicular, and the traced curve is an ellipse with those axes." },
  negative: { label: "Negative λ", M: [1, 2, 2, 1], note: "λ = 3 and λ = −1. Along the λ = −1 line, Ax points exactly opposite to x." },
  shear: { label: "Shear", M: [1, 1, 0, 1], note: "Only one eigen-direction (the x-axis, λ = 1, repeated). A shear is not diagonalizable." },
  rotation: { label: "Rotation", M: [0, -1, 1, 0], note: "A 90° rotation: Ax is always perpendicular to x. The eigenvalues are ±i, so there is no real eigenvector." },
};

const evenLabel = (v: number) => (v % 2 === 0 ? `${v}` : "");
const f2 = (v: number) => (Math.abs(v) < 5e-3 ? "0" : v.toFixed(2).replace(/\.?0+$/, ""));

/** Turn a unit vector x around the circle and watch Ax: where they line up, x is an eigenvector and |Ax| / |x| is the eigenvalue. */
export default function EigenExplorer({ preset = "distinct" }: { preset?: string }) {
  const [key, setKey] = useState(PRESETS[preset] ? preset : "distinct");
  const M = PRESETS[key]!.M;
  const [deg, setDeg] = useState(20);
  const [reveal, setReveal] = useState<"hide" | "show">("hide");
  const th = (deg * Math.PI) / 180;
  const x: [number, number] = [Math.cos(th), Math.sin(th)];
  const Ax = apply2(M, x);
  const ang = alignment(M, x);
  const lined = ang < 0.03 || ang > Math.PI - 0.03;
  const lam = (ang < Math.PI / 2 ? 1 : -1) * Math.hypot(Ax[0], Ax[1]);
  const e = eigenSummary(M);
  const [a, b, c, d] = M;

  return (
    <WidgetFrame
      title="Eigenvector hunt"
      controls={
        <>
          <Segmented label="Matrix" value={key} onChange={setKey} options={Object.entries(PRESETS).map(([v, p]) => ({ value: v, label: p.label }))} />
          <Slider label="angle of x" value={deg} min={0} max={360} step={1} onChange={setDeg} format={(v) => `${v}°`} />
          <Segmented label="Eigen-lines" value={reveal} onChange={setReveal} options={[{ value: "hide", label: "Hide" }, { value: "show", label: "Reveal" }]} />
        </>
      }
      caption={
        <div className="space-y-1 text-sm">
          <p>
            <Tex tex={`A = \\begin{bmatrix} ${f2(a)} & ${f2(b)} \\\\ ${f2(c)} & ${f2(d)} \\end{bmatrix},\\quad \\mathbf x = (${f2(x[0])}, ${f2(x[1])}),\\quad A\\mathbf x = (${f2(Ax[0])}, ${f2(Ax[1])})`} />
          </p>
          <p className={lined ? "text-ink" : ""}>
            {lined
              ? `x and Ax are on one line: x is an eigenvector with λ ≈ ${f2(lam)}.`
              : `Angle between x and Ax: ${((ang * 180) / Math.PI).toFixed(0)}°. Turn x until the two arrows line up.`}
          </p>
          <p className="text-muted">
            {PRESETS[key]!.note}
            {reveal === "show" && (e.complex ? "" : ` Eigenvalues: ${f2(e.re[0])} and ${f2(e.re[1])}.`)}
          </p>
        </div>
      }
    >
      <Mafs height={340} viewBox={{ x: [-5.5, 5.5], y: [-5.5, 5.5] }} preserveAspectRatio="contain" pan={false}>
        <Coordinates.Cartesian subdivisions={false} xAxis={{ labels: evenLabel }} yAxis={{ labels: evenLabel }} />
        <Plot.Parametric xy={(t) => [Math.cos(t), Math.sin(t)]} domain={[0, 2 * Math.PI]} color={CX} weight={1} opacity={0.4} />
        <Plot.Parametric xy={(t) => apply2(M, [Math.cos(t), Math.sin(t)])} domain={[0, 2 * Math.PI]} color={CA} weight={1} opacity={0.4} />
        {reveal === "show" &&
          !e.complex &&
          e.vectors.map(({ v }, k) => <Line.ThroughPoints key={k} point1={[0, 0]} point2={v} color="#C9A7FF" style="dashed" />)}
        <Vector tip={Ax} color={CA} weight={3} />
        <Vector tip={x} color={CX} weight={3} />
      </Mafs>
    </WidgetFrame>
  );
}
