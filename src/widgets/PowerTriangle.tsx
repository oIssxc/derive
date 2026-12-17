import { useState } from "react";
import { Coordinates, Mafs, Polygon, Vector } from "mafs";
import { Tex } from "@/components/math/Tex";
import { Slider, WidgetFrame } from "./WidgetFrame";
import { acPower, cAbs, cArg, correctionCapacitor, deg } from "./phasor";

const CP = "#5FF4D0";
const CQ = "#FFB36B";
const CS = "#FF7A90";

/**
 * The power triangle of a load Z = R + jX on a 120 V rms, 60 Hz supply: P, Q, |S| and power factor,
 * plus the shunt capacitor that corrects the power factor to a target.
 */
export default function PowerTriangle({ R: R0 = 8, X: X0 = 6 }: { R?: number; X?: number }) {
  const [R, setR] = useState(R0);
  const [X, setX] = useState(X0);
  const [target, setTarget] = useState(0.95);
  const V = 120;
  const f = 60;
  const p = acPower(V, [R, X]);
  const C = correctionCapacitor(p.P, p.Q, V, f, target);
  const Qafter = p.Q - C * 2 * Math.PI * f * V * V;
  const scale = Math.max(Math.abs(p.P), Math.abs(p.Q), 1) / 4;
  const P = p.P / scale;
  const Q = p.Q / scale;
  const fmt = (v: number) => (Math.abs(v) >= 1000 ? `${(v / 1000).toFixed(2)}\\,\\text{k}` : v.toFixed(0));

  return (
    <WidgetFrame
      title="Power triangle"
      controls={
        <>
          <Slider label="R (Ω)" value={R} min={1} max={20} step={0.5} onChange={setR} />
          <Slider label="X (Ω)" value={X} min={-15} max={15} step={0.5} onChange={setX} />
          <Slider label="target pf" value={target} min={0.8} max={1} step={0.01} onChange={setTarget} format={(v) => v.toFixed(2)} />
        </>
      }
      caption={
        <div className="space-y-1 text-sm">
          <p>
            <Tex tex={`Z = ${R} ${X < 0 ? "-" : "+"} j${Math.abs(X)}\\ \\Omega,\\quad I = ${cAbs(p.I).toFixed(2)}\\angle ${deg(cArg(p.I)).toFixed(1)}^\\circ\\ \\text{A rms}`} />
          </p>
          <p>
            <Tex tex={`S = VI^* = ${fmt(p.P)}\\,\\text{W} ${p.Q < 0 ? "-" : "+"} j\\,${fmt(Math.abs(p.Q))}\\,\\text{var},\\quad |S| = ${fmt(p.mag)}\\,\\text{VA},\\quad \\text{pf} = ${p.pf.toFixed(3)}\\ ${Math.abs(p.Q) < 1e-9 ? "" : p.lagging ? "\\text{(lagging)}" : "\\text{(leading)}"}`} />
          </p>
          <p>
            {C > 0
              ? `A ${(C * 1e6).toFixed(1)} µF capacitor across the load supplies ${(p.Q - Qafter).toFixed(0)} var, cutting Q to ${Qafter.toFixed(0)} var for pf = ${target.toFixed(2)}. P is unchanged, and the line current drops.`
              : "The power factor already meets the target (or the load is capacitive), so no shunt capacitor helps."}
          </p>
          <p className="text-muted">Inductive loads (X &gt; 0) draw lagging reactive power Q &gt; 0; capacitive loads (X &lt; 0) supply it. Supply on 120 V rms, 60 Hz.</p>
        </div>
      }
    >
      <Mafs height={300} viewBox={{ x: [-1, 6], y: [-5, 5] }} preserveAspectRatio="contain" pan={false}>
        <Coordinates.Cartesian subdivisions={false} xAxis={{ labels: () => "" }} yAxis={{ labels: () => "" }} />
        <Polygon points={[[0, 0], [P, 0], [P, Q]]} color={CS} fillOpacity={0.12} weight={0} />
        <Vector tip={[P, 0]} color={CP} weight={3} />
        <Vector tail={[P, 0]} tip={[P, Q]} color={CQ} weight={3} />
        <Vector tip={[P, Q]} color={CS} weight={3} />
        {C > 0 && <Vector tail={[P, 0]} tip={[P, Qafter / scale]} color="#C9A7FF" weight={2} style="dashed" />}
      </Mafs>
    </WidgetFrame>
  );
}
