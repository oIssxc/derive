import { useState } from "react";
import { Circle, Coordinates, Mafs, MovablePoint, Vector } from "mafs";
import { Segmented, WidgetFrame } from "./WidgetFrame";
import { cAdd, cArg, cAbs, cDiv, cMul, cConj, cSub, deg, polarText, rectText, type C } from "./phasor";

const CZ = "#5FF4D0";
const CW = "#FFB36B";
const CR = "#FF7A90";

type Op = "add" | "sub" | "mul" | "div" | "conj";
const OPS: { value: Op; label: string }[] = [
  { value: "add", label: "z + w" },
  { value: "sub", label: "z − w" },
  { value: "mul", label: "z · w" },
  { value: "div", label: "z / w" },
  { value: "conj", label: "z*" },
];

const NOTES: Record<Op, string> = {
  add: "Addition is vector addition: put w tip-to-tail after z. This is how phasor voltages around a loop add up (KVL).",
  sub: "z − w is the arrow from the tip of w to the tip of z. Its length is the distance between the two points.",
  mul: "Multiplying multiplies the lengths and adds the angles. Multiplying by j turns by +90°; that is why an inductor's voltage leads its current.",
  div: "Dividing divides the lengths and subtracts the angles. I = V / Z: the current lags the voltage by the angle of Z.",
  conj: "The conjugate reflects z across the real axis (same length, opposite angle). z·z* = |z|², which is why complex power uses V·I*.",
};

const evenLabel = (v: number) => (v % 2 === 0 ? `${v}` : "");

/** Drag two complex numbers z and w and see their sum, difference, product, quotient or conjugate in rectangular and polar form. */
export default function ComplexPlane({ op: op0 = "mul" }: { op?: Op }) {
  const [z, setZ] = useState<C>([2, 1]);
  const [w, setW] = useState<C>([1, 1.5]);
  const [op, setOp] = useState<Op>(OPS.some((o) => o.value === op0) ? op0 : "mul");
  let r: C | null = null;
  try {
    r = op === "add" ? cAdd(z, w) : op === "sub" ? cSub(z, w) : op === "mul" ? cMul(z, w) : op === "div" ? cDiv(z, w) : cConj(z);
  } catch {
    r = null;
  }
  const snap = ([x, y]: C): C => [Math.round(x * 4) / 4, Math.round(y * 4) / 4];
  const unaryOp = op === "conj";

  return (
    <WidgetFrame
      title="Complex plane"
      controls={<Segmented label="Operation" value={op} onChange={setOp} options={OPS} />}
      caption={
        <div className="space-y-1 text-sm">
          <p>
            <span style={{ color: CZ }}>z = {rectText(z)} = {polarText(z)}</span>
            {!unaryOp && (
              <>
                {"   "}
                <span style={{ color: CW }}>w = {rectText(w)} = {polarText(w)}</span>
              </>
            )}
          </p>
          <p style={{ color: CR }}>
            {OPS.find((o) => o.value === op)!.label} = {r ? `${rectText(r)} = ${polarText(r)}` : "undefined (w = 0)"}
            {r && op === "mul" && ` (angles: ${deg(cArg(z)).toFixed(1)}° + ${deg(cArg(w)).toFixed(1)}°; lengths: ${cAbs(z).toFixed(2)} × ${cAbs(w).toFixed(2)})`}
          </p>
          <p className="text-muted">{NOTES[op]} Drag the points to change z and w.</p>
        </div>
      }
    >
      <Mafs height={340} viewBox={{ x: [-5, 5], y: [-5, 5] }} preserveAspectRatio="contain" pan={false}>
        <Coordinates.Cartesian subdivisions={false} xAxis={{ labels: evenLabel }} yAxis={{ labels: (v) => (v % 2 === 0 && v !== 0 ? `${v}j` : "") }} />
        <Circle center={[0, 0]} radius={1} color="#6b7280" fillOpacity={0} strokeStyle="dashed" />
        <Vector tip={z} color={CZ} weight={3} />
        {!unaryOp && <Vector tip={w} color={CW} weight={3} />}
        {r && op === "add" && <Vector tail={z} tip={r} color={CW} weight={1.5} opacity={0.6} />}
        {r && op === "sub" && <Vector tail={w} tip={z} color={CR} weight={1.5} opacity={0.6} />}
        {r && <Vector tip={r} color={CR} weight={3} />}
        <MovablePoint point={z} onMove={(p) => setZ(snap(p))} color={CZ} />
        {!unaryOp && <MovablePoint point={w} onMove={(p) => setW(snap(p))} color={CW} />}
      </Mafs>
    </WidgetFrame>
  );
}
