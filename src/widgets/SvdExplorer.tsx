import { useState } from "react";
import { Coordinates, Mafs, Polyline, Vector } from "mafs";
import { Tex } from "@/components/math/Tex";
import { Segmented, WidgetFrame } from "./WidgetFrame";
import { apply2, svd2, transpose2, unitCircle, type Mat2, type Vec2 } from "./linalg";

const C1 = "#5FF4D0";
const C2 = "#FFB36B";

const PRESETS: Record<string, { label: string; M: Mat2; note: string }> = {
  general: { label: "General", M: [3, 0, 4, 5], note: "σ₁ = 3√5 ≈ 6.71 and σ₂ = √5 ≈ 2.24: the circle becomes an ellipse with those semi-axes." },
  shear: { label: "Shear", M: [1, 1, 0, 1], note: "Even a shear, which has only one eigen-direction, has two perpendicular singular directions: σ = 1.62 and 0.62 (the golden ratio and its inverse)." },
  rank1: { label: "Rank 1", M: [1, 2, 2, 4], note: "A rank-1 matrix has σ₂ = 0: the whole circle collapses onto a segment of the column space." },
  symmetric: { label: "Symmetric", M: [2, 1, 1, 2], note: "For a symmetric positive definite matrix the SVD is the eigen-decomposition: U = V and σ = λ = 3, 1." },
};

const STAGES = [
  { value: "0", label: "x" },
  { value: "1", label: "Vᵀx" },
  { value: "2", label: "ΣVᵀx" },
  { value: "3", label: "UΣVᵀx = Ax" },
] as const;

const evenLabel = (v: number) => (v % 2 === 0 ? `${v}` : "");
const f2 = (v: number) => (Math.abs(v) < 5e-3 ? "0" : v.toFixed(2));
const mt = ([a, b, c, d]: Mat2) => `\\begin{bmatrix} ${f2(a)} & ${f2(b)} \\\\ ${f2(c)} & ${f2(d)} \\end{bmatrix}`;

/** The SVD as three moves: rotate (Vᵀ), stretch along the axes (Σ), rotate (U). The unit circle becomes the ellipse A maps it to. */
export default function SvdExplorer({ preset = "general" }: { preset?: string }) {
  const [key, setKey] = useState(PRESETS[preset] ? preset : "general");
  const [stage, setStage] = useState<(typeof STAGES)[number]["value"]>("3");
  const M = PRESETS[key]!.M;
  const { U, S, V } = svd2(M);
  const Vt = transpose2(V);
  const Sig: Mat2 = [S[0], 0, 0, S[1]];
  const k = Number(stage);
  const map = (p: Vec2): Vec2 => {
    let q = p;
    if (k >= 1) q = apply2(Vt, q);
    if (k >= 2) q = apply2(Sig, q);
    if (k >= 3) q = apply2(U, q);
    return q;
  };
  const circ = unitCircle().map(map);
  const v1: Vec2 = [V[0], V[2]];
  const v2: Vec2 = [V[1], V[3]];
  const lim = Math.max(2, S[0] * 1.15);

  return (
    <WidgetFrame
      title="Singular value decomposition"
      controls={
        <>
          <Segmented label="Matrix" value={key} onChange={setKey} options={Object.entries(PRESETS).map(([v, p]) => ({ value: v, label: p.label }))} />
          <Segmented label="Stage" value={stage} onChange={setStage} options={STAGES.map((s) => ({ value: s.value, label: s.label }))} />
        </>
      }
      caption={
        <div className="space-y-1 text-sm">
          <p>
            <Tex tex={`${mt(M)} = \\underbrace{${mt(U)}}_{U}\\underbrace{${mt(Sig)}}_{\\Sigma}\\underbrace{${mt(Vt)}}_{V^{\\mathsf T}}`} />
          </p>
          <p>
            The teal and orange arrows start as the right singular vectors v₁, v₂ (perpendicular). Step through the stages: Vᵀ turns them onto the axes, Σ stretches them by σ₁ = {f2(S[0])} and σ₂ = {f2(S[1])}, and U turns them to σ₁u₁ and σ₂u₂.
          </p>
          <p className="text-muted">{PRESETS[key]!.note}</p>
        </div>
      }
    >
      <Mafs height={340} viewBox={{ x: [-lim, lim], y: [-lim, lim] }} preserveAspectRatio="contain" pan={false}>
        <Coordinates.Cartesian subdivisions={false} xAxis={{ labels: evenLabel }} yAxis={{ labels: evenLabel }} />
        <Polyline points={unitCircle()} color="#6b7280" weight={1} />
        <Polyline points={circ} color="var(--accent)" weight={2.5} />
        <Vector tip={map(v1)} color={C1} weight={3} />
        <Vector tip={map(v2)} color={C2} weight={3} />
      </Mafs>
    </WidgetFrame>
  );
}
