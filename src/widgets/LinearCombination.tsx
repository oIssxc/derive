import { useState } from "react";
import { Coordinates, Line, Mafs, MovablePoint, Point, Vector } from "mafs";
import { Tex } from "@/components/math/Tex";
import { Segmented, Slider, WidgetFrame } from "./WidgetFrame";
import { combo2, type Vec2 } from "./linalg";

const C1 = "#5FF4D0";
const C2 = "#FFB36B";
const CT = "#FF7A90";

const PRESETS: Record<string, { label: string; v1: Vec2; v2: Vec2; b: Vec2; note: string }> = {
  independent: { label: "Independent", v1: [2, 1], v2: [-1, 1], b: [1, 2], note: "Two vectors that do not lie on one line span the whole plane: every target can be reached, in exactly one way." },
  dependent: { label: "Dependent", v1: [2, 1], v2: [-2, -1], b: [1, 2], note: "Here v₂ = −v₁. All combinations stay on one line through the origin, so a target off that line is unreachable." },
  mixing: { label: "Color mixing", v1: [3, 1], v2: [1, 2], b: [5, 5], note: "Think of v₁ and v₂ as two recipes (amounts of two ingredients per batch). Which numbers of batches give the target amounts?" },
};

const evenLabel = (v: number) => (v % 2 === 0 ? `${v}` : "");
const f2 = (v: number) => (Math.abs(v) < 5e-3 ? "0" : v.toFixed(2).replace(/\.?0+$/, ""));

/** Linear combinations c1 v1 + c2 v2 drawn tip to tail: reach a target, and see why dependent vectors only span a line. */
export default function LinearCombination({ preset = "independent" }: { preset?: string }) {
  const start = PRESETS[preset] ?? PRESETS.independent!;
  const [key, setKey] = useState(PRESETS[preset] ? preset : "independent");
  const [v1, setV1] = useState<Vec2>(start.v1);
  const [v2, setV2] = useState<Vec2>(start.v2);
  const [b, setB] = useState<Vec2>(start.b);
  const [c1, setC1] = useState(1);
  const [c2, setC2] = useState(1);
  const p1: Vec2 = [c1 * v1[0], c1 * v1[1]];
  const sum: Vec2 = [p1[0] + c2 * v2[0], p1[1] + c2 * v2[1]];
  const exact = combo2(v1, v2, b);
  const hit = Math.hypot(sum[0] - b[0], sum[1] - b[1]) < 0.08;
  const snap = ([x, y]: Vec2): Vec2 => [Math.round(x * 2) / 2, Math.round(y * 2) / 2];

  return (
    <WidgetFrame
      title="Linear combinations"
      controls={
        <>
          <Segmented
            label="Vectors"
            value={key}
            onChange={(k) => {
              const p = PRESETS[k]!;
              setKey(k);
              setV1(p.v1);
              setV2(p.v2);
              setB(p.b);
            }}
            options={Object.entries(PRESETS).map(([v, p]) => ({ value: v, label: p.label }))}
          />
          <Slider label={<Tex tex="c_1" />} value={c1} min={-3} max={3} step={0.05} onChange={setC1} format={f2} />
          <Slider label={<Tex tex="c_2" />} value={c2} min={-3} max={3} step={0.05} onChange={setC2} format={f2} />
        </>
      }
      caption={
        <div className="space-y-1 text-sm">
          <p>
            <Tex tex={`${f2(c1)}\\begin{bmatrix}${f2(v1[0])}\\\\${f2(v1[1])}\\end{bmatrix} + ${f2(c2)}\\begin{bmatrix}${f2(v2[0])}\\\\${f2(v2[1])}\\end{bmatrix} = \\begin{bmatrix}${f2(sum[0])}\\\\${f2(sum[1])}\\end{bmatrix},\\quad \\mathbf b = \\begin{bmatrix}${f2(b[0])}\\\\${f2(b[1])}\\end{bmatrix}`} />
          </p>
          <p className={hit ? "text-ink" : ""}>
            {hit
              ? "You reached the target."
              : exact
                ? "Drag the sliders until the tip lands on b (the red point). Drag the tips of v₁, v₂ and b to change them."
                : "v₁ and v₂ are parallel, so their span is a line. Unless b is on that line, no sliders reach it."}
          </p>
          <p className="text-muted">
            {PRESETS[key]!.note}
            {exact ? ` Exact answer: c₁ = ${f2(exact[0])}, c₂ = ${f2(exact[1])}.` : ""}
          </p>
        </div>
      }
    >
      <Mafs height={340} viewBox={{ x: [-5, 6], y: [-4, 6] }} preserveAspectRatio="contain" pan={false}>
        <Coordinates.Cartesian subdivisions={false} xAxis={{ labels: evenLabel }} yAxis={{ labels: evenLabel }} />
        {!exact && Math.hypot(...v1) > 1e-9 && <Line.ThroughPoints point1={[0, 0]} point2={v1} color="#9ca3af" style="dashed" />}
        <Vector tip={p1} color={C1} weight={3} opacity={0.85} />
        <Vector tail={p1} tip={sum} color={C2} weight={3} opacity={0.85} />
        <Point x={sum[0]} y={sum[1]} color="var(--accent)" />
        <MovablePoint point={b} onMove={(p) => setB(snap(p))} color={CT} />
        <Vector tip={v1} color={C1} weight={1.5} opacity={0.5} />
        <Vector tip={v2} color={C2} weight={1.5} opacity={0.5} />
        <MovablePoint point={v1} onMove={(p) => setV1(snap(p))} color={C1} />
        <MovablePoint point={v2} onMove={(p) => setV2(snap(p))} color={C2} />
      </Mafs>
    </WidgetFrame>
  );
}
