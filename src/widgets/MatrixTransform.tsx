import { useState } from "react";
import { Coordinates, Line, Mafs, Plot, Polygon, Vector } from "mafs";
import { Tex } from "@/components/math/Tex";
import { Segmented, Slider, WidgetFrame } from "./WidgetFrame";
import { apply2, det2, eigenSummary, type Mat2 } from "./linalg";

const C1 = "#5FF4D0";
const C2 = "#FFB36B";
const CE = "#C9A7FF";

const R30 = Math.PI / 6;
const PRESETS: Record<string, { label: string; M: Mat2; note: string }> = {
  rotation: { label: "Rotation 30°", M: [Math.cos(R30), -Math.sin(R30), Math.sin(R30), Math.cos(R30)], note: "A rotation keeps lengths and areas (det = 1) and has no real eigenvectors: every direction turns." },
  shear: { label: "Shear", M: [1, 1, 0, 1], note: "A shear slides each horizontal line sideways. Area is unchanged (det = 1); only the x-axis keeps its direction." },
  reflection: { label: "Reflection", M: [0, 1, 1, 0], note: "Reflection across y = x swaps e₁ and e₂. det = −1: areas are kept but orientation flips." },
  scale: { label: "Stretch", M: [2, 0, 0, 0.5], note: "A diagonal matrix stretches the axes: x by 2 and y by ½. The axes are the eigenvectors." },
  projection: { label: "Projection", M: [0.5, 0.5, 0.5, 0.5], note: "Projection onto the line y = x flattens the plane (det = 0). The line itself is kept (λ = 1) and its perpendicular is crushed (λ = 0)." },
  general: { label: "General", M: [2, 1, 1, 2], note: "A symmetric matrix: it stretches along two perpendicular eigen-directions, here by 3 and by 1." },
};

const evenLabel = (v: number) => (v % 2 === 0 ? `${v}` : "");
const f2 = (v: number) => (Math.abs(v) < 5e-3 ? "0" : v.toFixed(2).replace(/\.?0+$/, ""));

/** A 2x2 matrix as a map of the plane: the grid, the unit square, the images of e1, e2, the determinant as signed area and the real eigen-directions. */
export default function MatrixTransform({ preset = "shear" }: { preset?: string }) {
  const start = PRESETS[preset] ?? PRESETS.shear!;
  const [key, setKey] = useState(PRESETS[preset] ? preset : "shear");
  const [M, setM] = useState<Mat2>(start.M);
  const [showEig, setShowEig] = useState<"on" | "off">("on");
  const [a, b, c, d] = M;
  const set = (k: number) => (v: number) => {
    const next = [...M] as Mat2;
    next[k] = v;
    setM(next);
    setKey("custom");
  };
  const det = det2(M);
  const e = eigenSummary(M);
  const sq: [number, number][] = [[0, 0], [a, c], [a + b, c + d], [b, d]];
  const gridLines = [-3, -2, -1, 1, 2, 3];
  const note = key in PRESETS ? PRESETS[key]!.note : "Drag the sliders: the columns of the matrix are where e₁ and e₂ land.";
  const eigTex = e.complex
    ? `\\lambda = ${f2(e.re[0])} \\pm ${f2(e.im[0])}i\\ \\text{(no real eigenvectors)}`
    : `\\lambda_1 = ${f2(e.re[0])},\\ \\lambda_2 = ${f2(e.re[1])}`;

  return (
    <WidgetFrame
      title="Matrix as a transformation"
      controls={
        <>
          <Segmented
            label="Matrix"
            value={key}
            onChange={(k) => {
              setKey(k);
              if (PRESETS[k]) setM(PRESETS[k]!.M);
            }}
            options={[...Object.entries(PRESETS).map(([v, p]) => ({ value: v, label: p.label })), ...(key === "custom" ? [{ value: "custom", label: "Custom" }] : [])]}
          />
          <Slider label="a (row 1)" value={a} min={-3} max={3} step={0.1} onChange={set(0)} format={f2} />
          <Slider label="b (row 1)" value={b} min={-3} max={3} step={0.1} onChange={set(1)} format={f2} />
          <Slider label="c (row 2)" value={c} min={-3} max={3} step={0.1} onChange={set(2)} format={f2} />
          <Slider label="d (row 2)" value={d} min={-3} max={3} step={0.1} onChange={set(3)} format={f2} />
          <Segmented label="Eigenvectors" value={showEig} onChange={setShowEig} options={[{ value: "on", label: "Show" }, { value: "off", label: "Hide" }]} />
        </>
      }
      caption={
        <div className="space-y-1 text-sm">
          <p>
            <Tex tex={`A = \\begin{bmatrix} ${f2(a)} & ${f2(b)} \\\\ ${f2(c)} & ${f2(d)} \\end{bmatrix},\\quad A\\mathbf e_1 = (${f2(a)}, ${f2(c)}),\\ A\\mathbf e_2 = (${f2(b)}, ${f2(d)})`} />
          </p>
          <p>
            <Tex tex={`\\det A = ${f2(det)}\\ \\text{(signed area of the image of the unit square)},\\quad ${eigTex}`} />
          </p>
          <p className="text-muted">{note}</p>
        </div>
      }
    >
      <Mafs height={340} viewBox={{ x: [-4, 4], y: [-4, 4] }} preserveAspectRatio="contain" pan={false}>
        <Coordinates.Cartesian subdivisions={false} xAxis={{ labels: evenLabel }} yAxis={{ labels: evenLabel }} />
        {gridLines.map((k) => (
          <Plot.Parametric key={`v${k}`} xy={(t) => apply2(M, [k, t])} domain={[-6, 6]} color="#6b7280" weight={1} opacity={0.5} />
        ))}
        {gridLines.map((k) => (
          <Plot.Parametric key={`h${k}`} xy={(t) => apply2(M, [t, k])} domain={[-6, 6]} color="#6b7280" weight={1} opacity={0.5} />
        ))}
        <Polygon points={sq} color={det < 0 ? "#FF7A90" : "var(--accent)"} fillOpacity={0.25} weight={1.5} />
        {showEig === "on" &&
          !e.complex &&
          e.vectors.map(({ v, lambda }, k) => (
            <Line.ThroughPoints key={k} point1={[0, 0]} point2={v} color={CE} style="dashed" opacity={Math.abs(lambda) < 1e-9 ? 0.5 : 0.9} />
          ))}
        <Vector tip={[a, c]} color={C1} weight={3} />
        <Vector tip={[b, d]} color={C2} weight={3} />
      </Mafs>
    </WidgetFrame>
  );
}
