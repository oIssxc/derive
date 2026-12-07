import { useState } from "react";
import { Coordinates, Line, Mafs, Plot, Text, Vector, useMovablePoint } from "mafs";
import { Tex } from "@/components/math/Tex";
import { Segmented, WidgetFrame } from "./WidgetFrame";
import { angleBetweenDeg, angleDeg, dot, mag, vadd, vscale, vsub, type Vec2 } from "./mechanics";

const C_A = "#5FF4D0";
const C_B = "#FFB36B";
const C_R = "#F79BD3";
const LIM = 6;

const snap = ([x, y]: Vec2): Vec2 => [
  Math.max(-LIM, Math.min(LIM, Math.round(x * 4) / 4)),
  Math.max(-LIM, Math.min(LIM, Math.round(y * 4) / 4)),
];
const f2 = (n: number) => (Math.abs(n) < 5e-3 ? "0.00" : n.toFixed(2));

/** Two draggable vectors from the origin: sum or difference tip-to-tail, components, dot product. */
export default function VectorAdder() {
  const pa = useMovablePoint([3, 1], { color: C_A, constrain: (p) => snap(p) });
  const pb = useMovablePoint([1, 2.5], { color: C_B, constrain: (p) => snap(p) });
  const [op, setOp] = useState<"sum" | "diff">("sum");
  const [showComp, setShowComp] = useState<"on" | "off">("on");

  const A: Vec2 = [pa.x, pa.y];
  const B: Vec2 = [pb.x, pb.y];
  const Bused: Vec2 = op === "sum" ? B : vscale(B, -1);
  const R: Vec2 = op === "sum" ? vadd(A, B) : vsub(A, B);
  const th = angleBetweenDeg(A, B);
  const d = dot(A, B);

  // arc for the angle between A and B, drawn at radius 0.8 the short way round
  const a0 = (angleDeg(A) * Math.PI) / 180;
  let delta = (angleDeg(B) * Math.PI) / 180 - a0;
  if (delta > Math.PI) delta -= 2 * Math.PI;
  if (delta < -Math.PI) delta += 2 * Math.PI;
  const arcR = Math.min(0.8, 0.5 * Math.min(mag(A), mag(B)));
  const hasAngle = Number.isFinite(th) && arcR > 0.05;
  const mid = a0 + delta / 2;

  const rName = op === "sum" ? "A + B" : "A − B";
  const rTex = op === "sum" ? "\\vec A + \\vec B" : "\\vec A - \\vec B";

  return (
    <WidgetFrame
      title="Vector adder"
      controls={
        <>
          <Segmented
            label="Show"
            value={op}
            onChange={setOp}
            options={[
              { value: "sum", label: "A + B" },
              { value: "diff", label: "A − B" },
            ]}
          />
          <Segmented
            label="Components"
            value={showComp}
            onChange={setShowComp}
            options={[
              { value: "on", label: "Show" },
              { value: "off", label: "Hide" },
            ]}
          />
        </>
      }
      caption={
        <div className="space-y-1">
          <div className="grid gap-1 font-mono text-xs text-ink sm:grid-cols-3">
            <p style={{ color: C_A }}>
              A = ({f2(A[0])}, {f2(A[1])}) · |A| = {f2(mag(A))} · {mag(A) ? angleDeg(A).toFixed(1) : "—"}°
            </p>
            <p style={{ color: C_B }}>
              B = ({f2(B[0])}, {f2(B[1])}) · |B| = {f2(mag(B))} · {mag(B) ? angleDeg(B).toFixed(1) : "—"}°
            </p>
            <p style={{ color: C_R }}>
              {rName} = ({f2(R[0])}, {f2(R[1])}) · |{rName}| = {f2(mag(R))} · {mag(R) ? angleDeg(R).toFixed(1) : "—"}°
            </p>
          </div>
          <p>
            <Tex
              tex={`\\vec A\\cdot\\vec B = A_xB_x + A_yB_y = ${f2(d)} = |\\vec A||\\vec B|\\cos\\theta,\\quad \\theta = ${Number.isFinite(th) ? th.toFixed(1) : "\\text{undefined}"}^\\circ`}
            />
          </p>
          <p>
            <Tex tex={`${rTex} = (A_x ${op === "sum" ? "+" : "-"} B_x,\\ A_y ${op === "sum" ? "+" : "-"} B_y)`} />
          </p>
          <p>
            Drag the tips of A and B. The dashed copy of {op === "sum" ? "B" : "−B"} starts at the tip of A (tip-to-tail), and the
            resultant runs from the origin to its tip. Notice the dot product is zero exactly when the vectors are perpendicular and
            negative when the angle between them is obtuse.
          </p>
        </div>
      }
    >
      <Mafs height={340} viewBox={{ x: [-LIM, LIM], y: [-LIM, LIM], padding: 0.3 }} pan={false} zoom={false}>
        <Coordinates.Cartesian subdivisions={false} />
        {showComp === "on" && (
          <>
            <Line.Segment point1={[0, 0]} point2={[A[0], 0]} color={C_A} style="dashed" weight={1.5} opacity={0.7} />
            <Line.Segment point1={[A[0], 0]} point2={A} color={C_A} style="dashed" weight={1.5} opacity={0.7} />
            <Line.Segment point1={[0, 0]} point2={[B[0], 0]} color={C_B} style="dashed" weight={1.5} opacity={0.7} />
            <Line.Segment point1={[B[0], 0]} point2={B} color={C_B} style="dashed" weight={1.5} opacity={0.7} />
          </>
        )}
        {hasAngle && (
          <Plot.Parametric
            xy={(s) => [arcR * Math.cos(a0 + s * delta), arcR * Math.sin(a0 + s * delta)]}
            domain={[0, 1]}
            color="#D0D0D0"
            weight={1.5}
          />
        )}
        {hasAngle && (
          <Text x={(arcR + 0.45) * Math.cos(mid)} y={(arcR + 0.45) * Math.sin(mid)} size={13} color="#D0D0D0">
            θ
          </Text>
        )}
        {op === "diff" && mag(B) > 0 && <Vector tail={[0, 0]} tip={Bused} color={C_B} weight={1.5} opacity={0.4} style="dashed" />}
        <Vector tail={A} tip={vadd(A, Bused)} color={C_B} weight={2} style="dashed" />
        <Vector tail={[0, 0]} tip={R} color={C_R} weight={3.5} />
        <Vector tail={[0, 0]} tip={A} color={C_A} weight={3} />
        <Vector tail={[0, 0]} tip={B} color={C_B} weight={3} />
        <Text x={A[0]} y={A[1]} attach={A[1] >= 0 ? "n" : "s"} size={14} color={C_A}>
          A
        </Text>
        <Text x={B[0]} y={B[1]} attach={B[1] >= 0 ? "n" : "s"} size={14} color={C_B}>
          B
        </Text>
        <Text x={R[0]} y={R[1]} attach={R[0] >= 0 ? "e" : "w"} size={14} color={C_R}>
          {rName}
        </Text>
        {pa.element}
        {pb.element}
      </Mafs>
    </WidgetFrame>
  );
}
